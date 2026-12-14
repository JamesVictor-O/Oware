import "server-only";
import { CoingeckoError } from "@/lib/coingecko/client";
import { onchainTokenPrices, simplePrice } from "@/lib/coingecko/endpoints";
import { formatAmount } from "@/lib/currencies";
import { receiverByHandle } from "@/lib/db/profiles";
import { supabase } from "@/lib/db/server";
import { JupiterError } from "@/lib/jupiter";
import type { Profile } from "@/lib/profile";
import { solBalance, tokenBalances, toNumber } from "@/lib/solana/balances";
import { SOL_DECIMALS, SOL_MINT, USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { checkToken } from "@/lib/token-check";
import { MIN_PAYMENT_UNITS, MIN_PAYMENT_USD } from "./minimum";
import type { PayerToken } from "./types";

/** A checkout problem the payer should read: plain English, one sentence, with an HTTP status. */
export class Refusal extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Maps upstream failures to sentences a payer can act on. Anything else is rethrown. */
export function asRefusal(e: unknown): unknown {
  if (e instanceof CoingeckoError) {
    console.error(e.message);
    return new Refusal("Live prices are unavailable right now. Try again in a minute.", 503);
  }
  if (e instanceof JupiterError) {
    console.error(e.message);
    return e.status === 429
      ? new Refusal("Lots of payments are being priced right now. Try again in a few seconds.", 503)
      : new Refusal("We couldn't find a fair price for that token right now. Try another token.", 502);
  }
  return e;
}

export const LOCK_SECONDS = 30;
/** Extra input on swaps: covers 1% slippage plus price drift during the rate lock. */
export const SWAP_BUFFER = 0.02;
/** SOL the payer keeps for network fees and account rent (about 0.005 SOL). */
export const FEE_RESERVE_LAMPORTS = BigInt(5_000_000);
const MAX_TOKENS = 8;

type InvoiceRow = {
  id: string;
  privy_user_id: string;
  amount: number;
  currency: string;
  note: string;
  expires_at: string | null;
  paid_at: string | null;
};

export type Target = {
  receiver: Profile;
  invoice: InvoiceRow | null;
  amount: number;
  currency: string;
};

/** Who is being paid and how much, in the receiver's currency. Invoices fix the amount. */
export async function resolveTarget({
  handle,
  invoice,
  amount,
}: {
  handle: string;
  invoice?: string;
  amount?: number;
}): Promise<Target> {
  const receiver = await receiverByHandle(handle);
  if (!receiver) throw new Refusal("There's no Oware account with that link.", 404);
  if (!receiver.wallet_address) throw new Refusal(`${handle} can't receive payments yet.`, 409);

  if (invoice) {
    const { data, error } = await supabase()
      .from("invoices")
      .select("*")
      .eq("id", invoice)
      .eq("privy_user_id", receiver.privy_user_id)
      .maybeSingle();
    if (error) throw error;
    const row = data as InvoiceRow | null;
    if (!row) throw new Refusal("This invoice link isn't valid. Ask for a new one.", 404);
    if (row.paid_at) throw new Refusal("This invoice has already been paid.", 409);
    if (row.expires_at && new Date(row.expires_at) < new Date())
      throw new Refusal("This invoice has expired. Ask for a new one.", 410);
    return { receiver, invoice: row, amount: Number(row.amount), currency: row.currency };
  }

  if (!amount || !(amount > 0)) throw new Refusal("Enter how much you want to send.");
  return { receiver, invoice: null, amount, currency: receiver.home_currency };
}

export type Priced = {
  usdcUnits: bigint;
  payerAmount: number;
  /** USD value of the USDC owed (USDC trades a hair off $1) */
  usdNeeded: number;
};

/** Cents for normal amounts; sub-cent payments keep 6 decimals so they never show as 0.00. */
function roundPayer(n: number) {
  return n >= 0.01 ? Math.round(n * 100) / 100 : Math.round(n * 1e6) / 1e6;
}

/** CO-1: receiver amount → exact USDC → payer currency, through live CoinGecko rates. */
export async function priceTarget(target: Target, payerCurrency: string): Promise<Priced> {
  const cur = target.currency;
  const pay = payerCurrency.toLowerCase();
  const usdc = (await simplePrice(["usd-coin"], [cur, pay, "usd"]))["usd-coin"];
  if (!usdc?.[cur]) throw new Refusal(`Live prices for ${cur.toUpperCase()} are unavailable right now.`, 503);
  if (!usdc[pay]) throw new Refusal(`We can't show prices in ${pay.toUpperCase()} yet. Pick another currency.`);

  const usdcUnits = BigInt(Math.round((target.amount / usdc[cur]) * 10 ** USDC_DECIMALS));
  if (usdcUnits < MIN_PAYMENT_UNITS) {
    const min = cur === "usd" ? MIN_PAYMENT_USD : Math.ceil(usdc[cur] * MIN_PAYMENT_USD);
    throw new Refusal(`The smallest payment is ${formatAmount(min, cur)}, so the network fee doesn't eat it.`);
  }
  const usdcAmount = toNumber(usdcUnits, USDC_DECIMALS);
  return {
    usdcUnits,
    payerAmount: roundPayer(usdcAmount * usdc[pay]),
    usdNeeded: usdcAmount * (usdc.usd ?? 1),
  };
}

export type Holding = { mint: string; units: bigint; decimals: number };

/** Every token the payer could spend. Native SOL replaces wrapped SOL (Jupiter wraps it). */
export async function holdings(wallet: string): Promise<{ list: Holding[]; lamports: bigint }> {
  const [tokens, lamports] = await Promise.all([tokenBalances(wallet), solBalance(wallet)]);
  tokens.delete(SOL_MINT);
  const list = [...tokens.values()].filter((t) => t.units > BigInt(0));
  const spendableSol = lamports - FEE_RESERVE_LAMPORTS;
  if (spendableSol > BigInt(0)) list.push({ mint: SOL_MINT, units: spendableSol, decimals: SOL_DECIMALS });
  return { list, lamports };
}

const TRUSTED: Record<string, string> = { [USDC_MINT]: "USDC", [SOL_MINT]: "SOL" };

/** CO-2 and CO-3: the payer's tokens, most valuable first, each with the amount needed and a verdict. */
export async function payerTokens(
  wallet: string,
  priced: Priced,
): Promise<{ tokens: PayerToken[]; feeProblem: string | null; held: Holding[] }> {
  const { list, lamports } = await holdings(wallet);
  const feeProblem =
    lamports < FEE_RESERVE_LAMPORTS
      ? lamports > BigInt(0)
        ? `This wallet has ${toNumber(lamports, SOL_DECIMALS).toFixed(4)} SOL, but every payment keeps about 0.005 SOL back for network fees. Add a little SOL, then try again.`
        : "Add about 0.005 SOL to this wallet to cover network fees, then try again."
      : null;
  if (!list.length) return { tokens: [], feeProblem, held: list };

  const prices = (await onchainTokenPrices(list.slice(0, 100).map((t) => t.mint))).data.attributes.token_prices;
  const valued = list
    .map((t) => {
      const usdPrice = t.mint === USDC_MINT ? priced.usdNeeded / toNumber(priced.usdcUnits, USDC_DECIMALS) : Number(prices[t.mint] ?? 0);
      const balance = toNumber(t.units, t.decimals);
      return { ...t, usdPrice, balance, usdValue: balance * usdPrice };
    })
    .filter((t) => t.usdPrice > 0 && t.usdValue >= 0.01)
    .sort((a, b) => b.usdValue - a.usdValue)
    .slice(0, MAX_TOKENS);

  const tokens = await Promise.all(
    valued.map(async (t): Promise<PayerToken> => {
      const needed =
        t.mint === USDC_MINT
          ? toNumber(priced.usdcUnits, USDC_DECIMALS)
          : (priced.usdNeeded / t.usdPrice) * (1 + SWAP_BUFFER);
      const base = {
        mint: t.mint,
        balance: t.balance,
        needed,
        usdPrice: t.usdPrice,
        usdValue: t.usdValue,
        enough: t.balance >= needed,
      };
      if (TRUSTED[t.mint]) return { ...base, symbol: TRUSTED[t.mint], logo: null, ok: true };
      try {
        const v = await checkToken(t.mint);
        return v.ok
          ? { ...base, symbol: v.symbol, logo: v.logo, ok: true }
          : { ...base, symbol: v.symbol, logo: v.logo, ok: false, reason: v.reason };
      } catch (e) {
        if (!(e instanceof CoingeckoError) || e.status !== 404) throw e;
        // Unknown to GeckoTerminal: no data means no way to judge it safely
        return { ...base, symbol: `${t.mint.slice(0, 4)}…`, logo: null, ok: false, reason: "We can't find market data for this token, so we can't accept it." };
      }
    }),
  );
  return { tokens, feeProblem, held: list };
}
