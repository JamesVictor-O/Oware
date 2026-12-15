import type { NextRequest } from "next/server";
import { z } from "zod";
import { createDirectCheckout, findDirectPayment, markTaken, solanaPayUrl, usdcText } from "@/lib/checkout/direct";
import { loadCheckout, recordPayment } from "@/lib/checkout/record";
import { priceTarget, Refusal, resolveTarget, roundPayer } from "@/lib/checkout/server";
import { checkoutRequestUrl } from "@/lib/checkout/request";
import { checkoutError } from "@/lib/checkout/respond";
import { explorerTx, type DirectResponse, type DirectStatus } from "@/lib/checkout/types";

const Body = z.object({
  handle: z.string().min(3).max(20),
  invoice: z.string().max(40).optional(),
  amount: z.number().positive().max(1_000_000_000).optional(),
  payerCurrency: z.string().regex(/^[a-z]{3}$/i, "Pick a currency."),
});

const noStore = { headers: { "cache-control": "no-store" } };

/**
 * POST /api/checkout/direct → pay without connecting a wallet.
 * Public. Returns the receiver's address, an exact USDC amount unique to this payment,
 * and a Solana Pay link for the QR code.
 */
export async function POST(request: Request) {
  try {
    const input = Body.parse(await request.json().catch(() => ({})));
    const payerCurrency = input.payerCurrency.toLowerCase();
    const target = await resolveTarget(input);
    const priced = await priceTarget(target, payerCurrency);
    const co = await createDirectCheckout(target, priced, payerCurrency);

    const scale = Number(co.units) / Number(priced.usdcUnits);
    const origin = new URL(request.url).origin;
    const anyToken = origin.startsWith("https://");
    const body: DirectResponse = {
      checkoutId: co.id,
      address: target.receiver.wallet_address,
      amountText: usdcText(co.units),
      solanaPay: solanaPayUrl({
        recipient: target.receiver.wallet_address,
        units: co.units,
        reference: co.reference,
        label: "Oware",
        message: target.invoice?.note ?? `Payment to ${target.receiver.handle}`,
        memo: `oware:${co.id}`,
      }),
      anyTokenPay: anyToken ? checkoutRequestUrl(origin, co.id) : null,
      payer: { currency: payerCurrency, amount: roundPayer(priced.payerAmount * scale) },
      expiresAt: co.expiresAt,
    };
    return Response.json(body, noStore);
  } catch (e) {
    return checkoutError(e);
  }
}

/** GET /api/checkout/direct?id=co_… → { status: "open" } until the payment lands, then the receipt. */
export async function GET(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id") ?? "";
    if (!/^co_[0-9a-f]{12}$/.test(id)) throw new Refusal("That payment isn't valid.");
    const co = await loadCheckout(id);
    if (!co || co.mode !== "direct") throw new Refusal("We can't find that payment.", 404);

    const paid = (signature: string) =>
      Response.json(
        {
          status: "paid",
          signature,
          explorer: explorerTx(signature),
          amount: Number(co.amount),
          currency: co.currency,
        } satisfies DirectStatus,
        noStore,
      );
    if (co.status === "paid" && co.signature) return paid(co.signature);

    // Two tries: a match can turn out to belong to another checkout
    for (let i = 0; i < 2; i++) {
      const found = await findDirectPayment(co);
      if (!found) break;
      const result = await recordPayment(co, found);
      if (result !== "taken") {
        if (result === "already") {
          const fresh = await loadCheckout(id);
          if (fresh?.signature) return paid(fresh.signature);
        }
        return paid(found.signature);
      }
      markTaken(co.receiver_wallet, found.signature);
    }
    return Response.json({ status: "open", expiresAt: co.expires_at ?? "" } satisfies DirectStatus, noStore);
  } catch (e) {
    return checkoutError(e);
  }
}
