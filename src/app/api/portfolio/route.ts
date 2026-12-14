import { after } from "next/server";
import { errorResponse } from "@/lib/api";
import { buyWaitingFor } from "@/lib/buying";
import { sweepRequests } from "@/lib/checkout/request";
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
    // Record Solana Pay payments that landed while nobody was watching (PL-2)
    after(() => sweepRequests({ privyUserId: profile.privy_user_id }).catch((e) => console.error("solana-pay sweep failed", e)));
    // Retry any stock or gold slice still waiting (SP-3); a no-op when nothing is waiting
    const waiting = BigInt(portfolio.pits.stocks.waitingUsdc) + BigInt(portfolio.pits.gold.waitingUsdc);
    if (profile.auto_invest && waiting > BigInt(0)) after(() => buyWaitingFor(profile.privy_user_id));
    return Response.json(portfolio);
  } catch (e) {
    return errorResponse(e);
  }
}
