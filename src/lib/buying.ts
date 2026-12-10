import "server-only";
import { randomUUID } from "node:crypto";
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
  type Signature,
} from "@solana/kit";
import { onchainTokenPrices } from "@/lib/coingecko/endpoints";
import { supabase } from "@/lib/db/server";
import { buildSwap, type JupInstruction } from "@/lib/jupiter";
import { pitLedger, reconcile } from "@/lib/pits";
import { profileByUser } from "@/lib/db/profiles";
import { getUserWallet } from "@/lib/privy/server";
import { sendSponsored, SponsorLimitError, withoutCloseAccount } from "@/lib/privy/sponsor";
import type { Profile } from "@/lib/profile";
import { PriceUnavailable } from "@/lib/pyth";
import { stockReference } from "@/lib/stock-price";
import { tokenBalances } from "@/lib/solana/balances";
import { PIT_ASSETS, USDC_MINT } from "@/lib/solana/constants";
import { solanaRpc } from "@/lib/solana/rpc";
import { isUsMarketOpen, stockBuyDecision } from "@/lib/split";

/**
 * SP-3: buys the stock and gold slices that are waiting in USDC.
 * - Gold is bought at the market price whenever a slice is waiting.
 * - Stocks are bought only during the regular US session, and only when the token trades within
 *   STOCKS_MAX_PREMIUM_PCT of the real share price (Finnhub, or Pyth). Otherwise the slice keeps waiting.
 * The server signs with Oware's Privy signer (receivers opt in with "Allow fair-price buying");
 * Privy pays the fees, and the signer's policy only allows Jupiter and token-account instructions.
 */

/** Smallest slice worth a transaction: $1 */
const MIN_BUY = BigInt(1_000_000);
/** Refuse a buy that would move the token's own market more than this (percent) */
const MAX_PRICE_IMPACT_PCT = 1;
const MAX_PREMIUM_PCT = Number(process.env.STOCKS_MAX_PREMIUM_PCT || 1);
/** Pyth prices older than this don't count as "now" */
const MAX_REFERENCE_AGE_MS = 5 * 60_000;

export type BuyPit = "stocks" | "gold";
export type BuyOutcome =
  | { pit: BuyPit; status: "bought"; usdcUnits: string; signature: string }
  | { pit: BuyPit; status: "waiting"; reason: string }
  | { pit: BuyPit; status: "nothing" };

function fromJupiter(ix: JupInstruction): Instruction {
  return {
    programAddress: address(ix.programId),
    accounts: ix.accounts.map((a) => ({
      address: address(a.pubkey),
      role: a.isSigner
        ? a.isWritable
          ? AccountRole.WRITABLE_SIGNER
          : AccountRole.READONLY_SIGNER
        : a.isWritable
          ? AccountRole.WRITABLE
          : AccountRole.READONLY,
    })),
    data: new Uint8Array(Buffer.from(ix.data, "base64")),
  };
}

/** Waits up to ~30s for a sent transaction. "unknown" means it may still land. */
async function settle(signature: string): Promise<"ok" | "failed" | "unknown"> {
  const rpc = solanaRpc();
  for (let i = 0; i < 15; i++) {
    const { value } = await rpc.getSignatureStatuses([signature as Signature]).send();
    const s = value[0];
    if (s?.err) return "failed";
    if (s?.confirmationStatus === "confirmed" || s?.confirmationStatus === "finalized") return "ok";
    await new Promise((r) => setTimeout(r, 2000));
  }
  return "unknown";
}

/** Is it fair to buy the stocks token right now? Returns the reason if not. */
async function stocksFair(tokenPrice: number | null): Promise<{ ok: true; premiumPct: number } | { ok: false; reason: string }> {
  if (!isUsMarketOpen()) return { ok: false, reason: "Waiting for a fair price. The US market is closed." };
  if (tokenPrice == null) return { ok: false, reason: "Waiting for a fair price. We couldn't read the token's price." };
  let ref;
  try {
    ref = await stockReference();
  } catch (e) {
    if (e instanceof PriceUnavailable) console.warn(`Stock reference unavailable: ${e.message}`);
    else throw e;
    return { ok: false, reason: "Waiting for a fair price. We couldn't check the real stock price." };
  }
  if (ref.session && ref.session !== "regular")
    return { ok: false, reason: "Waiting for a fair price. The US market is closed." };
  if (ref.at && Date.now() - ref.at.getTime() > MAX_REFERENCE_AGE_MS)
    return { ok: false, reason: "Waiting for a fair price. The real stock price isn't live right now." };

  const d = stockBuyDecision({ tokenPrice, referencePrice: ref.price, marketOpen: true, maxPremiumPct: MAX_PREMIUM_PCT });
  if (!d.buy)
    return { ok: false, reason: `Waiting for a fair price. The token costs ${d.premiumPct.toFixed(1)}% more than the real share.` };
  return { ok: true, premiumPct: ((tokenPrice - ref.price) / ref.price) * 100 };
}

async function buyOne(args: {
  profile: Profile;
  walletId: string;
  pit: BuyPit;
  mint: string;
  max: bigint;
  detail: string;
}): Promise<BuyOutcome> {
  const { profile, pit } = args;
  const db = supabase();
  const ref = `buy_${randomUUID()}`;

  const { data: reserved, error } = await db.rpc("reserve_pit_buy", {
    p_user: profile.privy_user_id,
    p_pit: pit,
    p_ref: ref,
    p_max: args.max.toString(),
    p_min: MIN_BUY.toString(),
  });
  if (error) throw error;
  const units = BigInt(reserved ?? 0);
  if (units <= BigInt(0)) return { pit, status: "nothing" };

  const release = () => db.from("pit_ledger").delete().eq("ref", ref);
  try {
    const owner = address(profile.wallet_address);
    const swap = await buildSwap({ inputMint: USDC_MINT, outputMint: args.mint, amount: units, taker: owner, slippageBps: 100 });
    if (Number(swap.priceImpactPct) * 100 > MAX_PRICE_IMPACT_PCT) {
      await release();
      return { pit, status: "waiting", reason: "Waiting for a fair price. There isn't enough trading to buy this much right now." };
    }

    const instructions = withoutCloseAccount([
      ...swap.computeBudgetInstructions.map(fromJupiter),
      ...swap.otherInstructions.map(fromJupiter),
      ...swap.setupInstructions.map(fromJupiter),
      fromJupiter(swap.swapInstruction),
      ...(swap.cleanupInstruction ? [fromJupiter(swap.cleanupInstruction)] : []),
    ]);
    const tables: Record<Address, Address[]> = Object.fromEntries(
      Object.entries(swap.addressesByLookupTableAddress ?? {}).map(([t, list]) => [address(t), list.map(address)]),
    );
    const { value: blockhash } = await solanaRpc().getLatestBlockhash({ commitment: "confirmed" }).send();
    const tx = compileTransaction(
      pipe(
        createTransactionMessage({ version: 0 }),
        (m) => setTransactionMessageFeePayer(owner, m),
        (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
        (m) => appendTransactionMessageInstructions(instructions, m),
        (m) => compressTransactionMessageUsingAddressLookupTables(m, tables),
      ),
    );
    if (getTransactionEncoder().encode(tx).length > 1232) throw new Error("Buy transaction too large");

    const sent = await sendSponsored({
      userId: profile.privy_user_id,
      walletId: args.walletId,
      transaction: getBase64EncodedWireTransaction(tx),
    });
    const signature = sent.hash;
    const result = await settle(signature);
    if (result === "failed") {
      await release();
      return { pit, status: "waiting", reason: "Waiting for a fair price. The price moved during the buy; we'll try again." };
    }
    // "unknown": keep the reservation. If it never lands, the USDC shows up again through reconcile().
    if (result === "unknown") console.warn(`Buy ${signature} not confirmed yet; keeping reservation ${ref}`);

    const { error: actError } = await db.from("activity").insert({
      privy_user_id: profile.privy_user_id,
      kind: "sow",
      amount_usdc: units.toString(),
      title: pit === "stocks" ? "Bought US stocks" : "Bought gold",
      detail: args.detail,
      token_symbol: pit === "stocks" ? "SPYx" : "XAUt0",
      signature,
    });
    if (actError) console.error("Buy recorded on-chain but activity insert failed", actError);
    return { pit, status: "bought", usdcUnits: units.toString(), signature };
  } catch (e) {
    await release();
    throw e;
  }
}

/**
 * Buys whatever stock and gold slices are waiting for one receiver. Safe to call often:
 * reservations are atomic, and an empty pit is a no-op.
 */
export async function buyWaiting(profile: Profile): Promise<BuyOutcome[]> {
  const pits: { pit: BuyPit; mint: string | null }[] = [
    { pit: "gold", mint: PIT_ASSETS.gold },
    { pit: "stocks", mint: PIT_ASSETS.stocks },
  ];
  if (!profile.auto_invest)
    return pits.map(({ pit }) => ({ pit, status: "waiting", reason: "Turn on fair-price buying in Settings to buy this." }));

  const [ledger, balances] = await Promise.all([pitLedger(profile.privy_user_id), tokenBalances(profile.wallet_address)]);
  const usdc = reconcile(ledger, balances.get(USDC_MINT)?.units ?? BigInt(0));
  if (pits.every(({ pit }) => usdc[pit] < MIN_BUY)) return pits.map(({ pit }) => ({ pit, status: "nothing" }));

  const wallet = await getUserWallet(profile.privy_user_id);
  if (!wallet?.id || !wallet.embedded)
    return pits.map(({ pit }) => ({ pit, status: "waiting", reason: "Buying needs your Oware wallet." }));

  const mints = pits.map((p) => p.mint).filter((m): m is string => !!m);
  const prices = mints.length ? (await onchainTokenPrices(mints)).data.attributes.token_prices : {};
  const priceOf = (m: string) => (prices[m] ? Number(prices[m]) : null);

  const out: BuyOutcome[] = [];
  for (const { pit, mint } of pits) {
    if (usdc[pit] < MIN_BUY) {
      out.push({ pit, status: "nothing" });
      continue;
    }
    if (!mint) {
      out.push({ pit, status: "waiting", reason: "This pit isn't set up yet." });
      continue;
    }
    let detail = "Bought at the market price";
    if (pit === "stocks") {
      const fair = await stocksFair(priceOf(mint));
      if (!fair.ok) {
        out.push({ pit, status: "waiting", reason: fair.reason });
        continue;
      }
      detail = `Bought at a fair price · ${Math.abs(fair.premiumPct).toFixed(2)}% ${fair.premiumPct >= 0 ? "above" : "below"} the real share price`;
    }
    try {
      out.push(await buyOne({ profile, walletId: wallet.id, pit, mint, max: usdc[pit], detail }));
    } catch (e) {
      if (e instanceof SponsorLimitError) {
        out.push({ pit, status: "waiting", reason: e.message });
        continue;
      }
      console.error(`Buying ${pit} failed`, e);
      out.push({ pit, status: "waiting", reason: "Waiting to buy. Something went wrong; we'll try again." });
    }
  }
  return out;
}

/** Background trigger (after a payment lands, the dashboard loads, or the cron runs). Never throws. */
export async function buyWaitingFor(privyUserId: string) {
  try {
    const profile = await profileByUser(privyUserId);
    if (!profile?.auto_invest) return;
    const out = await buyWaiting(profile);
    for (const o of out) if (o.status === "bought") console.log(`Bought ${o.pit} for ${privyUserId}: ${o.signature}`);
  } catch (e) {
    console.error("Background buy failed", e);
  }
}
