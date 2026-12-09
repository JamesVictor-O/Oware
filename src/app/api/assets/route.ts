import type { NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { assetCandidates } from "@/lib/assets";

/**
 * GET /api/assets?type=etf|stock|commodity
 * Tokenized assets available on Solana, deepest market first (from CoinGecko RWA + onchain data).
 * Used to choose NEXT_PUBLIC_STOCKS_MINT and NEXT_PUBLIC_GOLD_MINT.
 */
export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") ?? "etf";
  if (type !== "etf" && type !== "stock" && type !== "commodity") {
    return Response.json({ error: "type must be etf, stock or commodity" }, { status: 400 });
  }
  try {
    return Response.json({ type, candidates: await assetCandidates(type), source: "coingecko" });
  } catch (e) {
    return errorResponse(e);
  }
}
