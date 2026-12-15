import "server-only";
import { randomBytes } from "node:crypto";
import { address, getBase58Decoder, isAddress } from "@solana/kit";
import { simplePrice } from "@/lib/coingecko/endpoints";
import { formatAmount, formatPayerMoney } from "@/lib/currencies";
import { profileByUser } from "@/lib/db/profiles";
import { supabase } from "@/lib/db/server";
import { toNumber } from "@/lib/solana/balances";
import { SOL_MINT, USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { solanaRpc } from "@/lib/solana/rpc";
import { loadCheckout, recordPayment, type CheckoutRow } from "./record";
import { payerTokens, priceTarget, Refusal, resolveTarget, SWAP_BUFFER, type Priced } from "./server";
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

/** Solana Pay URL for a checkout started on the payer's page: any token the wallet holds can pay it. */
export function checkoutRequestUrl(origin: string, checkoutId: string) {
  return `solana:${encodeURIComponent(`${origin}/api/solana-pay?${new URLSearchParams({ checkout: checkoutId })}`)}`;
}

/**
 * Picks the token that pays (USDC, else SOL, else the most valuable accepted token; risky ones
 * are refused through the CoinGecko checks) and builds the one-signature payment: swap to USDC
 * if needed, then the exact USDC to the receiver, tagged with the checkout memo and reference.
 */
async function buildForWallet(args: {
  account: string;
  priced: Priced;
  receiverWallet: string;
  owed: string;
  checkoutId: string;
  reference: string;
}) {
  const { tokens, feeProblem, held } = await payerTokens(args.account, args.priced, args.receiverWallet);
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
        : `This wallet doesn't hold enough to pay ${args.owed}. Open the payment link to pay another way.`,
    );
  }

  const h = held.find((t) => t.mint === token.mint)!;
  const estimate =
    token.mint === USDC_MINT
      ? args.priced.usdcUnits
      : BigInt(Math.ceil((args.priced.usdNeeded / token.usdPrice) * (1 + SWAP_BUFFER) * 10 ** h.decimals));

  const built = await buildPayment({
    checkoutId: args.checkoutId,
    wallet: args.account,
    receiver: args.receiverWallet,
    usdcUnits: args.priced.usdcUnits,
    mint: token.mint,
    symbol: token.symbol,
    estimate,
    max: h.units,
    reference: args.reference,
  });
  const spend = toNumber(built.payUnits, h.decimals).toLocaleString("en-US", { maximumFractionDigits: 6 });
  return { built, token, spend };
}

/**
 * The payer page's QR code. The page already opened a checkout (exact USDC, reference key) and
 * polls it; the wallet that scans it pays that checkout with whatever it holds.
 */
export async function buildCheckoutRequest({ checkoutId, account }: { checkoutId: string; account: string }) {
  if (!isAddress(account)) throw new Refusal("That wallet address isn't valid.");
  const co = await loadCheckout(checkoutId);
  if (!co || co.mode !== "direct" || !co.reference) throw new Refusal("We can't find this payment. Scan the code on the payment page again.", 404);
  if (co.status === "paid") throw new Refusal("This payment has already been made.", 409);

  const units = BigInt(co.usdc_units);
  // USDC trades a hair off $1: price the dollars needed from CoinGecko, as checkout does
  const usdcUsd = (await simplePrice(["usd-coin"], ["usd"]))["usd-coin"]?.usd ?? 1;
  const priced: Priced = {
    usdcUnits: units,
    payerAmount: Number(co.payer_amount),
    usdNeeded: toNumber(units, USDC_DECIMALS) * usdcUsd,
  };
  const owed = formatAmount(Number(co.amount), co.currency);
  const { built, token, spend } = await buildForWallet({
    account,
    priced,
    receiverWallet: co.receiver_wallet,
    owed,
    checkoutId: co.id,
    reference: co.reference,
  });

  const { error } = await supabase()
    .from("checkouts")
    .update({ payer_wallet: account, pay_mint: token.mint, pay_symbol: token.symbol, pay_units: built.payUnits.toString() })
    .eq("id", co.id)
    .eq("status", "open");
  if (error) throw error;

  const receiver = await profileByUser(co.privy_user_id);
  return {
    transaction: built.transaction,
    message: `${owed} to ${receiver?.handle ?? "your payee"}. You pay ${spend} ${token.symbol}.`,
  };
}

/** Wallet label for a checkout's QR code. */
export async function checkoutLabel(checkoutId: string) {
  const co = await loadCheckout(checkoutId);
  if (!co) throw new Refusal("We can't find this payment.", 404);
  const receiver = await profileByUser(co.privy_user_id);
  return `Oware · ${receiver?.handle ?? "payment"}`;
}

export async function buildRequestPayment({ handle, invoice, account }: { handle: string; invoice: string; account: string }) {
  if (!isAddress(account)) throw new Refusal("That wallet address isn't valid.");
  const target = await resolveTarget({ handle, invoice });
  // A wallet sends no locale; price in dollars for the message
  const priced = await priceTarget(target, "usd");
  const checkoutId = `co_${randomBytes(6).toString("hex")}`;
  const reference = getBase58Decoder().decode(randomBytes(32));

  const { built, token, spend } = await buildForWallet({
    account,
    priced,
    receiverWallet: target.receiver.wallet_address,
    owed: formatAmount(target.amount, target.currency),
    checkoutId,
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
