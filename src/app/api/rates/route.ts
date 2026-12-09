import type { NextRequest } from "next/server";
import { simplePrice } from "@/lib/coingecko/endpoints";
import { CoingeckoError } from "@/lib/coingecko/client";

/**
 * GET /api/rates?vs=ngn,ghs,kes
 * What 1 USDC is worth in each currency right now (dashboard values, cash-out fair-rate check).
 */
export async function GET(request: NextRequest) {
  const vs = (request.nextUrl.searchParams.get("vs") ?? "ngn,ghs,kes")
    .toLowerCase()
    .split(",")
    .filter(Boolean);
  try {
    const data = await simplePrice(["usd-coin"], [...vs, "usd"]);
    return Response.json({
      usdc: data["usd-coin"],
      source: "coingecko",
      at: Date.now(),
    });
  } catch (e) {
    const status = e instanceof CoingeckoError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
}
