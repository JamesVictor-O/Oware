import { after } from "next/server";
import { errorResponse } from "@/lib/api";
import { requireProfile } from "@/lib/db/session";
import { snapshotRates } from "@/lib/fx";
import { portfolioFor } from "@/lib/portfolio";

/** GET /api/portfolio → what each pit is worth now (wallet balances × CoinGecko prices) */
export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request);
    const portfolio = await portfolioFor(profile);
    // Keep today's GHS/KES rate for the month chart, after the response is sent
    after(() => snapshotRates(portfolio.fx).catch((e) => console.error("fx snapshot failed", e)));
    return Response.json(portfolio);
  } catch (e) {
    return errorResponse(e);
  }
}
