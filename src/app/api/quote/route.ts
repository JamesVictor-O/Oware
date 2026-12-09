import type { NextRequest } from "next/server";
import { z } from "zod";
import { onchainTokenPrices, simplePrice } from "@/lib/coingecko/endpoints";
import { CoingeckoError } from "@/lib/coingecko/client";

const Query = z.object({
  amount: z.coerce.number().positive(), // invoice amount in the receiver's currency
  currency: z.string().length(3), // receiver currency, e.g. ngn
  payer: z.string().length(3).default("usd"), // payer currency, e.g. gbp
  mints: z.string().optional(), // comma-separated Solana mints the payer holds
});

/**
 * GET /api/quote?amount=50000&currency=ngn&payer=gbp&mints=So111...,DezX...
 *
 * 1. Converts the invoice to USDC with CoinGecko fiat prices.
 * 2. Shows the payer what that is in their own currency.
 * 3. Prices each token the payer holds with CoinGecko onchain data.
 */
export async function GET(request: NextRequest) {
  const parsed = Query.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success)
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const { amount, currency, payer, mints } = parsed.data;
  const cur = currency.toLowerCase();
  const pay = payer.toLowerCase();

  try {
    const fiat = await simplePrice(["usd-coin"], [cur, pay, "usd"]);
    const usdc = fiat["usd-coin"];
    if (!usdc?.[cur] || !usdc?.[pay]) {
      return Response.json(
        { error: `Currency not supported: ${cur} or ${pay}` },
        { status: 400 },
      );
    }

    const usdcNeeded = amount / usdc[cur];
    const payerAmount = usdcNeeded * usdc[pay];

    let tokens: { mint: string; usdPrice: number; amountNeeded: number }[] = [];
    if (mints) {
      const list = mints.split(",").filter(Boolean).slice(0, 30);
      const prices = (await onchainTokenPrices(list)).data.attributes
        .token_prices;
      const usdcUsd = usdc.usd ?? 1;
      tokens = list
        .filter((m) => prices[m])
        .map((m) => {
          const usdPrice = Number(prices[m]);
          return {
            mint: m,
            usdPrice,
            amountNeeded: (usdcNeeded * usdcUsd) / usdPrice,
          };
        });
    }

    return Response.json({
      invoice: { amount, currency: cur },
      usdcNeeded: Number(usdcNeeded.toFixed(6)),
      payer: { currency: pay, amount: Number(payerAmount.toFixed(2)) },
      tokens,
      lockSeconds: 30,
      source: "coingecko",
      at: Date.now(),
    });
  } catch (e) {
    const status = e instanceof CoingeckoError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
}
