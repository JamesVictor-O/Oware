import type { NextRequest } from "next/server";
import { isAddress } from "@solana/kit";
import { z } from "zod";
import { LOCK_SECONDS, payerTokens, priceTarget, resolveTarget } from "@/lib/checkout/server";
import { checkoutError } from "@/lib/checkout/respond";
import type { QuoteResponse } from "@/lib/checkout/types";

const Query = z.object({
  handle: z.string().min(3).max(20),
  invoice: z.string().max(40).optional(),
  amount: z.coerce.number().positive().max(1_000_000_000).optional(),
  payer: z.string().regex(/^[a-z]{3}$/i, "Pick a currency.").default("usd"),
  wallet: z.string().refine(isAddress, "That wallet address isn't valid.").optional(),
});

/**
 * GET /api/checkout/quote?handle=tolu&invoice=inv-…|amount=50000&payer=gbp[&wallet=…]
 * Public. CO-1 price in the payer's currency; with a wallet, CO-2/CO-3 tokens and verdicts.
 */
export async function GET(request: NextRequest) {
  try {
    const q = Query.parse(Object.fromEntries(request.nextUrl.searchParams));
    const target = await resolveTarget(q);
    const priced = await priceTarget(target, q.payer);
    const found = q.wallet ? await payerTokens(q.wallet, priced, target.receiver.wallet_address) : null;
    const wallet = found && { tokens: found.tokens, feeProblem: found.feeProblem };

    const body: QuoteResponse = {
      receiver: { handle: target.receiver.handle, currency: target.receiver.home_currency },
      invoice: target.invoice ? { id: target.invoice.id, note: target.invoice.note } : null,
      amount: target.amount,
      currency: target.currency,
      usdcUnits: priced.usdcUnits.toString(),
      payer: { currency: q.payer.toLowerCase(), amount: priced.payerAmount },
      wallet,
      lockSeconds: LOCK_SECONDS,
      at: Date.now(),
    };
    return Response.json(body, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return checkoutError(e);
  }
}
