import "server-only";
import { randomBytes } from "node:crypto";
import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  isAddress,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Instruction,
} from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from "@solana-program/token";
import { localToUsdcUnits, planCashOut, sandboxOffRampRate } from "@/lib/cashout";
import { usdcText } from "@/lib/checkout/direct";
import { Refusal } from "@/lib/checkout/server";
import { readPayment } from "@/lib/checkout/verify";
import { formatMoney } from "@/lib/currencies";
import { supabase, UNIQUE_VIOLATION } from "@/lib/db/server";
import { usdRates } from "@/lib/fx";
import { pitLedger, reconcile } from "@/lib/pits";
import type { Profile } from "@/lib/profile";
import { solBalance, tokenBalances } from "@/lib/solana/balances";
import { USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { solanaRpc } from "@/lib/solana/rpc";

/**
 * Cash out (PRD CA-1, CA-2).
 * - To a wallet: a real USDC transfer from the receiver's Oware wallet, signed by the receiver in the
 *   browser. Oware's server signer can't move tokens (its Privy policy denies transfers), by design.
 * - To a bank: simulated until an off-ramp partner is connected (CA-3). Recorded, but no money moves.
 * Both take from Spend first, then Dollars. Stocks and gold are never sold to cash out.
 */

const MIN_UNITS = BigInt(1_000_000); // $1
/** Lamports the wallet needs to pay its own fee: the fee, plus rent if the recipient has no USDC account yet */
const FEE_LAMPORTS = BigInt(10_000);
const ATA_RENT_LAMPORTS = BigInt(2_039_280);
const TOKEN_PROGRAMS = new Set(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]);

export type Withdrawal = {
  id: string;
  kind: "wallet" | "bank";
  status: "open" | "sent" | "simulated";
  usdc_units: number | string;
  from_spend: number | string;
  from_dollars: number | string;
  destination: string;
  local_amount: number | string;
  currency: string;
  rate: number | string;
  signature: string | null;
  created_at: string;
  completed_at: string | null;
};

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const newId = () => `wd_${randomBytes(6).toString("hex")}`;

/** What the receiver can cash out right now: Spend and Dollars, lined up with the wallet's real USDC. */
async function cashPits(profile: Profile) {
  const [ledger, balances] = await Promise.all([pitLedger(profile.privy_user_id), tokenBalances(profile.wallet_address)]);
  return reconcile(ledger, balances.get(USDC_MINT)?.units ?? BigInt(0));
}

async function marketRate(currency: string) {
  const rate = (await usdRates())[currency]?.perUsd;
  if (!rate) throw new Refusal("We couldn't get today's rate. Please try again in a minute.", 503);
  return rate;
}

function plan(units: bigint, pits: { spend: bigint; dollars: bigint }) {
  if (units < MIN_UNITS) throw new Refusal("The smallest cash-out is $1.");
  const p = planCashOut(units, pits.spend, pits.dollars);
  if (!p.ok) throw new Refusal(p.reason);
  return p;
}

export type WalletWithdrawalBuilt = {
  id: string;
  /** Base64 wire transaction for the receiver's Oware wallet to sign */
  transaction: string;
  /** True when the wallet holds too little SOL for the fee, so Privy should sponsor it */
  sponsor: boolean;
  usdc: string;
};

/** Builds a USDC transfer from the receiver's wallet to `to` and records it as open. */
export async function buildWalletWithdrawal(profile: Profile, input: { amount: number; to: string }): Promise<WalletWithdrawalBuilt> {
  const to = input.to.trim();
  if (!isAddress(to)) throw new Refusal("That isn't a Solana wallet address. Check it and try again.");
  if (to === profile.wallet_address) throw new Refusal("That's your own Oware wallet. Enter a different address.");

  const rpc = solanaRpc();
  const { value: target } = await rpc.getAccountInfo(address(to), { encoding: "base64" }).send();
  // Sending to a token account (not a wallet) would strand the money
  if (target && TOKEN_PROGRAMS.has(target.owner))
    throw new Refusal("That's a token account, not a wallet address. Use the wallet's main address.");

  const currency = profile.home_currency;
  const rate = await marketRate(currency);
  const units = localToUsdcUnits(input.amount, rate);
  const [pits, lamports] = await Promise.all([cashPits(profile), solBalance(profile.wallet_address)]);
  const p = plan(units, pits);

  const owner = createNoopSigner(address(profile.wallet_address));
  const usdc = address(USDC_MINT);
  const dest = address(to);
  const [[fromAta], [toAta]] = await Promise.all([
    findAssociatedTokenPda({ owner: owner.address, mint: usdc, tokenProgram: TOKEN_PROGRAM_ADDRESS }),
    findAssociatedTokenPda({ owner: dest, mint: usdc, tokenProgram: TOKEN_PROGRAM_ADDRESS }),
  ]);
  const { value: toAtaInfo } = await rpc.getAccountInfo(toAta, { encoding: "base64" }).send();

  const id = newId();
  const instructions: Instruction[] = [
    getCreateAssociatedTokenIdempotentInstruction({ payer: owner, ata: toAta, owner: dest, mint: usdc }),
    getTransferCheckedInstruction({
      source: fromAta,
      mint: usdc,
      destination: toAta,
      authority: owner,
      amount: units,
      decimals: USDC_DECIMALS,
    }),
    getAddMemoInstruction({ memo: `oware:${id}` }),
  ];
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  const tx = compileTransaction(
    pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(owner, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(instructions, m),
    ),
  );

  const { error } = await supabase()
    .from("withdrawals")
    .insert({
      id,
      privy_user_id: profile.privy_user_id,
      kind: "wallet",
      status: "open",
      usdc_units: units.toString(),
      from_spend: p.fromSpend.toString(),
      from_dollars: p.fromDollars.toString(),
      destination: to,
      local_amount: input.amount,
      currency,
      rate,
    });
  if (error) throw error;

  const needed = FEE_LAMPORTS + (toAtaInfo ? BigInt(0) : ATA_RENT_LAMPORTS);
  return { id, transaction: getBase64EncodedWireTransaction(tx), sponsor: lamports < needed, usdc: usdcText(units) };
}

export type WalletWithdrawalStatus = { status: "pending" } | { status: "sent"; signature: string };

/**
 * Records a signed withdrawal once it's on-chain: checks the memo and that the wallet's USDC went down
 * by the full amount, then takes it out of Spend and Dollars and adds it to Activity. Idempotent.
 */
export async function confirmWalletWithdrawal(profile: Profile, id: string, signature: string): Promise<WalletWithdrawalStatus> {
  const db = supabase();
  const { data, error } = await db
    .from("withdrawals")
    .select("*")
    .eq("id", id)
    .eq("privy_user_id", profile.privy_user_id)
    .eq("kind", "wallet")
    .maybeSingle();
  if (error) throw error;
  const w = data as Withdrawal | null;
  if (!w) throw new Refusal("We couldn't find that cash-out.", 404);
  if (w.status === "sent") return { status: "sent", signature: w.signature! };

  const chain = await readPayment(signature, profile.wallet_address);
  if (chain.state === "pending") return { status: "pending" };
  if (chain.state === "failed") throw new Refusal("The transfer didn't go through, so no money left your account.", 422);
  const units = BigInt(w.usdc_units);
  if (!chain.logs.some((l) => l.includes(`oware:${id}`)) || -chain.received < units)
    throw new Refusal("That transaction isn't this cash-out.", 422);

  const { data: claimed, error: claimError } = await db
    .from("withdrawals")
    .update({ status: "sent", signature, completed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "open")
    .select("id");
  if (claimError) {
    if (claimError.code === UNIQUE_VIOLATION) throw new Refusal("That transaction was already recorded.", 409);
    throw claimError;
  }
  if (!claimed?.length) return { status: "sent", signature };

  const writes = await Promise.all([
    db.from("pit_ledger").upsert(
      [
        { privy_user_id: profile.privy_user_id, pit: "spend", kind: "cash_out", usdc_units: `-${w.from_spend}`, ref: id },
        { privy_user_id: profile.privy_user_id, pit: "dollars", kind: "cash_out", usdc_units: `-${w.from_dollars}`, ref: id },
      ],
      { onConflict: "ref,pit,kind", ignoreDuplicates: true },
    ),
    db.from("activity").insert({
      privy_user_id: profile.privy_user_id,
      kind: "out",
      amount_usdc: units.toString(),
      title: `Sent to wallet ${short(w.destination)}`,
      detail: `${formatMoney(Number(w.local_amount), w.currency)} · ${usdcText(units)} USDC`,
      token_symbol: "USDC",
      signature,
    }),
  ]);
  const failed = writes.find((r) => r.error && r.error.code !== UNIQUE_VIOLATION)?.error;
  if (failed) {
    await db.from("withdrawals").update({ status: "open", signature: null, completed_at: null }).eq("id", id);
    throw failed;
  }
  return { status: "sent", signature };
}

/** Sandbox banks per currency, until an off-ramp partner supplies the receiver's real accounts (CA-3). */
export const SANDBOX_BANKS: Record<string, { id: string; name: string; mask: string }[]> = {
  ngn: [
    { id: "gtb", name: "GTBank", mask: "4821" },
    { id: "opay", name: "Opay", mask: "1190" },
  ],
  ghs: [
    { id: "gcb", name: "GCB Bank", mask: "3307" },
    { id: "momo", name: "MTN MoMo", mask: "5512" },
  ],
  kes: [
    { id: "equity", name: "Equity Bank", mask: "6604" },
    { id: "mpesa", name: "M-Pesa", mask: "2278" },
  ],
};

/**
 * CA-1, CA-3 (sandbox): prices a bank cash-out at the simulated off-ramp rate and records it.
 * No money moves and the pits don't change; the row says so.
 */
export async function simulateBankCashOut(profile: Profile, input: { amount: number; bankId: string }) {
  const currency = profile.home_currency;
  const bank = SANDBOX_BANKS[currency]?.find((b) => b.id === input.bankId);
  if (!bank) throw new Refusal("Pick one of your bank accounts.");
  const rate = sandboxOffRampRate(await marketRate(currency));
  const units = localToUsdcUnits(input.amount, rate);
  const p = plan(units, await cashPits(profile));

  const row = {
    id: newId(),
    privy_user_id: profile.privy_user_id,
    kind: "bank",
    status: "simulated",
    usdc_units: units.toString(),
    from_spend: p.fromSpend.toString(),
    from_dollars: p.fromDollars.toString(),
    destination: `${bank.name} ••${bank.mask}`,
    local_amount: input.amount,
    currency,
    rate,
    completed_at: new Date().toISOString(),
  };
  const { error } = await supabase().from("withdrawals").insert(row);
  if (error) throw error;
  return row;
}

export async function recentWithdrawals(privyUserId: string): Promise<Withdrawal[]> {
  const { data, error } = await supabase()
    .from("withdrawals")
    .select("*")
    .eq("privy_user_id", privyUserId)
    .neq("status", "open")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data ?? []) as Withdrawal[];
}
