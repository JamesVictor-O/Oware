import { z } from "zod";
import { loadCheckout, recordPayment } from "@/lib/checkout/record";
import { Refusal } from "@/lib/checkout/server";
import { checkoutError } from "@/lib/checkout/respond";
import { explorerTx, type ConfirmResponse } from "@/lib/checkout/types";
import { verifyPayment } from "@/lib/checkout/verify";

const Body = z.object({
  checkoutId: z.string().regex(/^co_[0-9a-f]{12}$/, "That payment isn't valid."),
  signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, "That transaction isn't valid."),
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * POST /api/checkout/confirm { checkoutId, signature } (CO-6), for wallet checkouts.
 * Public. Verifies the payment on-chain, then records it once. Safe to call repeatedly.
 * Returns { status: "pending" } until the chain confirms.
 */
export async function POST(request: Request) {
  try {
    const { checkoutId, signature } = Body.parse(await request.json().catch(() => ({})));
    const co = await loadCheckout(checkoutId);
    if (!co) throw new Refusal("We can't find that payment.", 404);

    const paid = () =>
      Response.json({
        status: "paid",
        signature,
        explorer: explorerTx(signature),
        amount: Number(co.amount),
        currency: co.currency,
      } satisfies ConfirmResponse);

    if (co.status === "paid") {
      if (co.signature !== signature) throw new Refusal("This payment was already completed by another transaction.", 409);
      return paid();
    }

    // The wallet usually returns once the transaction lands; allow a few seconds for the RPC to catch up
    const args = { signature, checkoutId, receiver: co.receiver_wallet, usdcUnits: BigInt(co.usdc_units) };
    let verdict = await verifyPayment(args);
    for (let i = 0; i < 4 && verdict.state === "pending"; i++) {
      await wait(1500);
      verdict = await verifyPayment(args);
    }
    if (verdict.state === "pending") return Response.json({ status: "pending" } satisfies ConfirmResponse, { status: 202 });
    if (verdict.state === "failed") throw new Refusal(verdict.reason, 422);

    const result = await recordPayment(co, { signature, received: verdict.received, from: verdict.from });
    if (result === "taken") throw new Refusal("That transaction was already used for another payment.", 409);
    return paid();
  } catch (e) {
    return checkoutError(e);
  }
}
