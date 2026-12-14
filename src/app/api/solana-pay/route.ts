import { z } from "zod";
import { buildRequestPayment } from "@/lib/checkout/request";
import { asRefusal, Refusal } from "@/lib/checkout/server";
import { profileByHandle } from "@/lib/db/profiles";

/**
 * Solana Pay transaction request (PRD PL-2), called by the payer's wallet, not by Oware's pages.
 *   GET  /api/solana-pay?handle=…&invoice=…  → { label, icon }
 *   POST /api/solana-pay?handle=…&invoice=…  { account } → { transaction, message }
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
    const { handle } = Query.parse(Object.fromEntries(url.searchParams));
    const receiver = await profileByHandle(handle);
    if (!receiver) throw new Refusal("We couldn't find that payment link.", 404);
    return Response.json({ label: `Oware · ${receiver.handle}`, icon: `${url.origin}/apple-icon.png` }, { headers: CORS });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  try {
    const query = Query.parse(Object.fromEntries(new URL(request.url).searchParams));
    const { account } = Body.parse(await request.json().catch(() => ({})));
    return Response.json(await buildRequestPayment({ ...query, account }), { headers: CORS });
  } catch (e) {
    return fail(e);
  }
}
