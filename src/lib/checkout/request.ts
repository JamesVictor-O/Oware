import "server-only";
import { randomBytes } from "node:crypto";
import { address, getBase58Decoder, isAddress } from "@solana/kit";
import { formatAmount, formatPayerMoney } from "@/lib/currencies";
import { supabase } from "@/lib/db/server";
import { toNumber } from "@/lib/solana/balances";
import { USDC_MINT, SOL_MINT } from "@/lib/solana/constants";
import { solanaRpc } from "@/lib/solana/rpc";
import { recordPayment, type CheckoutRow } from "./record";
import { payerTokens, priceTarget, Refusal, resolveTarget, SWAP_BUFFER } from "./server";
import { buildPayment } from "./transaction";
import { verifyPayment } from "./verify";

/**
 * Solana Pay transaction requests (PRD PL-2). An invoice's QR code encodes
 * `solana:https://<site>/api/solana-pay?handle=…&invoice=…`. A wallet that scans it POSTs the
 * payer's address; Oware prices the invoice live (CoinGecko), picks a token the payer can use
 * (USDC, else SOL, else their most valuable accepted token) and returns a ready-made transaction:
 * the same one-signature payment as the checkout page, plus a reference key.
 * Spec: https://docs.solanapay.com/spec#specification-transaction-request
 */

/** Solana Pay URL for an invoice (the https link must be URL-encoded because it has a query string). */
export function transactionRequestUrl(origin: string, handle: string, invoice: string) {
  const link = `${origin}/api/solana-pay?${new URLSearchParams({ handle, invoice })}`;
  return `solana:${encodeURIComponent(link)}`;
}

export async function buildRequestPayment({ handle, invoice, account }: { handle: string; invoice: string; account: string }) {
  if (!isAddress(account)) throw new Refusal("That wallet address isn't valid.");
  const target = await resolveTarget({ handle, invoice });
  // A wallet sends no locale; price in dollars for the message
  const priced = await priceTarget(target, "usd");

  const { tokens, feeProblem, held } = await payerTokens(account, priced);
  if (feeProblem) throw new Refusal(feeProblem);
  const usable = tokens.filter((t) => t.ok && t.enough);
  const token =
    usable.find((t) => t.mint === USDC_MINT) ??
    usable.find((t) => t.mint === SOL_MINT) ??
    [...usable].sort((a, b) => b.usdValue - a.usdValue)[0];
  if (!token) {
    const refused = tokens.find((t) => !t.ok && t.reason);
    throw new Refusal(
      refused && !tokens.some((t) => t.ok)
        ? refused.reason!
        : `This wallet doesn't hold enough to pay ${formatAmount(target.amount, target.currency)}. Open the payment link to pay another way.`,
    );
  }

  const h = held.find((t) => t.mint === token.mint)!;
  const estimate =
    token.mint === USDC_MINT
      ? priced.usdcUnits
      : BigInt(Math.ceil((priced.usdNeeded / token.usdPrice) * (1 + SWAP_BUFFER) * 10 ** h.decimals));
  const checkoutId = `co_${randomBytes(6).toString("hex")}`;
  const reference = getBase58Decoder().decode(randomBytes(32));

  const built = await buildPayment({
    checkoutId,
    wallet: account,
    receiver: target.receiver.wallet_address,
    usdcUnits: priced.usdcUnits,
    mint: token.mint,
    symbol: token.symbol,
    estimate,
    max: h.units,
    reference,
  });

  const { error } = await supabase().from("checkouts").insert({
    id: checkoutId,
    mode: "request",
    reference,
    privy_user_id: target.receiver.privy_user_id,
    invoice_id: target.invoice?.id ?? null,
    receiver_wallet: target.receiver.wallet_address,
    payer_wallet: account,
    pay_mint: token.mint,
    pay_symbol: token.symbol,
    pay_units: built.payUnits.toString(),
    usdc_units: priced.usdcUnits.toString(),
    amount: target.amount,
    currency: target.currency,
    payer_currency: "usd",
    payer_amount: priced.payerAmount,
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  });
  if (error) throw error;

  const spend = toNumber(built.payUnits, h.decimals).toLocaleString("en-US", { maximumFractionDigits: 6 });
  return {
    transaction: built.transaction,
    message: `${formatAmount(target.amount, target.currency)} to ${target.receiver.handle} (${formatPayerMoney(priced.payerAmount, "usd")}). You pay ${spend} ${token.symbol}.`,
  };
}

/**
 * Finds and records Solana Pay request payments for a receiver (optionally one invoice).
 * Nothing calls Oware back after a wallet sends, so this runs when the receiver's dashboard
 * loads and while the share sheet is open. Returns how many were recorded.
 */
export async function sweepRequests({ privyUserId, invoiceId }: { privyUserId: string; invoiceId?: string }) {
  const db = supabase();
  let q = db
    .from("checkouts")
    .select("*")
    .eq("privy_user_id", privyUserId)
    .eq("mode", "request")
    .eq("status", "open")
    .gte("created_at", new Date(Date.now() - 24 * 3600_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(10);
  if (invoiceId) q = q.eq("invoice_id", invoiceId);
  const { data, error } = await q;
  if (error) throw error;

  let recorded = 0;
  const rpc = solanaRpc();
  for (const co of (data ?? []) as CheckoutRow[]) {
    if (!co.reference) continue;
    const sigs = await rpc.getSignaturesForAddress(address(co.reference), { limit: 5, commitment: "confirmed" }).send();
    for (const s of sigs) {
      if (s.err) continue;
      const v = await verifyPayment({
        signature: s.signature,
        checkoutId: co.id,
        receiver: co.receiver_wallet,
        usdcUnits: BigInt(co.usdc_units),
      });
      if (v.state !== "paid") continue;
      const r = await recordPayment(co, { signature: s.signature, received: v.received, from: v.from });
      if (r === "recorded") recorded++;
      break;
    }
  }
  return recorded;
}
