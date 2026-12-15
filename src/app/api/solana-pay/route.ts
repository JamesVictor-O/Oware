import { z } from "zod";
import { buildCheckoutRequest, buildRequestPayment, checkoutLabel } from "@/lib/checkout/request";
import { asRefusal, Refusal } from "@/lib/checkout/server";
import { profileByHandle } from "@/lib/db/profiles";

/**
 * Solana Pay transaction request (PRD PL-2), called by the payer's wallet, not by Oware's pages.
 *   GET  /api/solana-pay?handle=…&invoice=…  → { label, icon }
 *   POST /api/solana-pay?handle=…&invoice=…  { account } → { transaction, message }
 *   …or ?checkout=co_… for the QR on the payer's page (a checkout that page already opened)
 * Spec: https://docs.solanapay.com/spec#specification-transaction-request
 * Wallets call this cross-origin, so every response allows any origin.
 */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, accept-encoding",
  "cache-control": "no-store",
};

const Query = z.object({
  handle: z.string().min(3).max(20),
  invoice: z.string().regex(/^inv-[0-9a-f]{8}$/, "That invoice link isn't valid."),
});
const CheckoutQuery = z.object({ checkout: z.string().regex(/^co_[0-9a-f]{12}$/, "That payment code isn't valid.") });
const Body = z.object({ account: z.string().min(32).max(44) });

function fail(e: unknown) {
  const err = asRefusal(e);
  // Wallets show `message` to the payer
  if (err instanceof Refusal) return Response.json({ error: err.message, message: err.message }, { status: err.status, headers: CORS });
  if (err instanceof z.ZodError) {
    const message = err.issues[0]?.message ?? "That request isn't valid.";
    return Response.json({ error: message, message }, { status: 400, headers: CORS });
  }
  console.error("solana-pay failed", err);
  const message = "Something went wrong. Open the payment link to pay instead.";
  return Response.json({ error: message, message }, { status: 500, headers: CORS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const icon = `${url.origin}/apple-icon.png`;
    if (url.searchParams.has("checkout")) {
      const { checkout } = CheckoutQuery.parse(Object.fromEntries(url.searchParams));
      return Response.json({ label: await checkoutLabel(checkout), icon }, { headers: CORS });
    }
    const { handle } = Query.parse(Object.fromEntries(url.searchParams));
    const receiver = await profileByHandle(handle);
    if (!receiver) throw new Refusal("We couldn't find that payment link.", 404);
    return Response.json({ label: `Oware · ${receiver.handle}`, icon }, { headers: CORS });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const { account } = Body.parse(await request.json().catch(() => ({})));
    if ("checkout" in params) {
      const { checkout } = CheckoutQuery.parse(params);
      return Response.json(await buildCheckoutRequest({ checkoutId: checkout, account }), { headers: CORS });
    }
    const query = Query.parse(params);
    return Response.json(await buildRequestPayment({ ...query, account }), { headers: CORS });
  } catch (e) {
    return fail(e);
  }
}
