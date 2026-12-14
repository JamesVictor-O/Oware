import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { address, getBase58Decoder } from "@solana/kit";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { supabase, UNIQUE_VIOLATION } from "@/lib/db/server";
import { solanaRpc } from "@/lib/solana/rpc";
import { USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { toNumber } from "@/lib/solana/balances";
import type { CheckoutRow } from "./record";
import { roundPayer, type Priced, type Target } from "./server";
import { readPayment } from "./verify";

/** How long the page holds the amount. Payments that land later still match for a day. */
export const DIRECT_MINUTES = 30;
const MATCH_WINDOW_MS = 24 * 3600_000;
/** Unique amounts vary in the 4th decimal: 0.0001 USDC steps, so exchanges that round to 4 places still match. */
const STEP = BigInt(100);
/** The unique extra stays under about 1% of the payment (5 to 99 steps: 0.0005 to 0.0099 USDC). */
function maxSteps(units: bigint) {
  const onePercent = Number(units / BigInt(100) / STEP);
  return Math.min(99, Math.max(5, onePercent));
}

/** USDC as a plain decimal string with no rounding: 36630412 → "36.630412" */
export function usdcText(units: bigint) {
  const base = BigInt(10) ** BigInt(USDC_DECIMALS);
  const frac = (units % base).toString().padStart(USDC_DECIMALS, "0").replace(/0+$/, "");
  return frac ? `${units / base}.${frac}` : `${units / base}`;
}

/**
 * Solana Pay transfer request (spec: docs.solanapay.com). Any compatible wallet that scans it
 * pre-fills the recipient, the exact USDC amount, our reference key and memo.
 */
export function solanaPayUrl(args: { recipient: string; units: bigint; reference: string; label: string; message: string; memo: string }) {
  const q = new URLSearchParams({
    amount: usdcText(args.units),
    "spl-token": USDC_MINT,
    reference: args.reference,
    label: args.label,
    message: args.message,
    memo: args.memo,
  });
  return `solana:${args.recipient}?${q.toString().replace(/\+/g, "%20")}`;
}

/**
 * Creates a direct checkout: a random reference key for Solana Pay, and an amount that is unique
 * among this receiver's open direct checkouts (exchange withdrawals can't carry a reference).
 * The receiver always gets at least the quoted amount: the extra is under 0.01 USDC.
 */
export async function createDirectCheckout(target: Target, priced: Priced, payerCurrency: string) {
  const db = supabase();
  const rounded = ((priced.usdcUnits + STEP - BigInt(1)) / STEP) * STEP;
  const since = new Date(Date.now() - MATCH_WINDOW_MS).toISOString();

  for (let attempt = 0; attempt < 6; attempt++) {
    const units = rounded + STEP * BigInt(randomInt(1, maxSteps(rounded) + 1));
    // A plain select (not a HEAD count) so database errors keep their codes
    const { data: clash, error: countError } = await db
      .from("checkouts")
      .select("id")
      .eq("receiver_wallet", target.receiver.wallet_address)
      .eq("usdc_units", units.toString())
      .eq("mode", "direct")
      .eq("status", "open")
      .gte("created_at", since)
      .limit(1);
    if (countError) throw countError;
    if (clash.length) continue;

    const id = `co_${randomBytes(6).toString("hex")}`;
    const reference = getBase58Decoder().decode(randomBytes(32));
    const expiresAt = new Date(Date.now() + DIRECT_MINUTES * 60_000).toISOString();
    const { error } = await db.from("checkouts").insert({
      id,
      mode: "direct",
      privy_user_id: target.receiver.privy_user_id,
      invoice_id: target.invoice?.id ?? null,
      receiver_wallet: target.receiver.wallet_address,
      payer_wallet: null,
      pay_mint: USDC_MINT,
      pay_symbol: "USDC",
      pay_units: units.toString(),
      usdc_units: units.toString(),
      amount: target.amount,
      currency: target.currency,
      payer_currency: payerCurrency,
      // What the payer actually sends, in their currency
      payer_amount: roundPayer(priced.payerAmount * (toNumber(units, USDC_DECIMALS) / toNumber(priced.usdcUnits, USDC_DECIMALS))),
      reference,
      expires_at: expiresAt,
    });
    if (error) {
      if (error.code === UNIQUE_VIOLATION) continue;
      throw error;
    }
    return { id, units, reference, expiresAt };
  }
  throw new Error("Couldn't find a unique amount for this payment");
}

/** Signatures already checked for a receiver: their USDC change, or null if they're not a match candidate. */
const seen = new Map<string, bigint | null>();
function remember(key: string, value: bigint | null) {
  if (seen.size > 5000) seen.delete(seen.keys().next().value!);
  seen.set(key, value);
}

/** A match that turned out to belong to another checkout: skip it from now on. */
export function markTaken(receiver: string, signature: string) {
  remember(`${receiver}:${signature}`, null);
}

export type Found = { signature: string; received: bigint; from: string | null };

/**
 * Looks for the payment of a direct checkout:
 * 1. Solana Pay: any successful transaction that references our key and pays the receiver in full.
 * 2. Copy and paste: a transfer into the receiver's USDC account of exactly the unique amount,
 *    after the checkout was created, that isn't another Oware checkout's payment.
 */
export async function findDirectPayment(co: CheckoutRow): Promise<Found | null> {
  const rpc = solanaRpc();
  const owed = BigInt(co.usdc_units);
  const created = Math.floor(new Date(co.created_at).getTime() / 1000) - 60;

  if (co.reference) {
    const sigs = await rpc.getSignaturesForAddress(address(co.reference), { limit: 10, commitment: "confirmed" }).send();
    for (const s of sigs) {
      if (s.err) continue;
      const tx = await readPayment(s.signature, co.receiver_wallet);
      if (tx.state === "landed" && tx.received >= owed) return { signature: s.signature, received: tx.received, from: tx.from };
    }
  }

  const [ata] = await findAssociatedTokenPda({
    owner: address(co.receiver_wallet),
    mint: address(USDC_MINT),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  });
  const sigs = await rpc.getSignaturesForAddress(ata, { limit: 25, commitment: "confirmed" }).send();
  for (const s of sigs) {
    if (s.err || (s.blockTime !== null && Number(s.blockTime) < created)) continue;
    const key = `${co.receiver_wallet}:${s.signature}`;
    let received = seen.get(key);
    let from: string | null = null;
    if (received === undefined || received === owed) {
      const tx = await readPayment(s.signature, co.receiver_wallet);
      if (tx.state === "pending") continue;
      // A wallet checkout carries its own memo: never let it pay a direct one
      const otherCheckout = tx.state === "landed" && tx.logs.some((l) => l.includes("oware:co_") && !l.includes(`oware:${co.id}`));
      received = tx.state === "landed" && !otherCheckout ? tx.received : null;
      from = tx.state === "landed" ? tx.from : null;
      remember(key, received);
    }
    if (received === owed) return { signature: s.signature, received, from };
  }
  return null;
}
