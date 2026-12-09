import type { NextRequest } from "next/server";
import { checkToken } from "@/lib/token-check";
import { CoingeckoError } from "@/lib/coingecko/client";

/** GET /api/token-check?mint=<solana mint> → { ok, symbol, reason? } */
export async function GET(request: NextRequest) {
  const mint = request.nextUrl.searchParams.get("mint");
  if (!mint)
    return Response.json({ error: "mint is required" }, { status: 400 });
  try {
    return Response.json(await checkToken(mint));
  } catch (e) {
    const status = e instanceof CoingeckoError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
}
