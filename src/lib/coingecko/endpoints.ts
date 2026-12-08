import "server-only";
import { cg, SOLANA_NETWORK } from "./client";

/* ---------- Fiat and coin prices ---------- */

/** /simple/price: e.g. ids "usd-coin,solana", vs "ngn,ghs,kes,gbp,usd" */
export function simplePrice(ids: string[], vs: string[]) {
  return cg<Record<string, Record<string, number>>>("/simple/price", {
    ids: ids.join(","),
    vs_currencies: vs.join(","),
    include_24hr_change: true,
  });
}

/** /exchange_rates: BTC-denominated rates for every supported fiat (covers GHS, KES, XOF...) */
export function exchangeRates() {
  return cg<{ rates: Record<string, { name: string; unit: string; value: number; type: string }> }>(
    "/exchange_rates",
    {},
    { revalidate: 60 },
  );
}

/** Historical prices in a currency. Only NGN and ZAR (of the African currencies) work here. */
export function marketChart(id: string, vs: string, days: number | "max") {
  return cg<{ prices: [number, number][] }>(`/coins/${id}/market_chart`, { vs_currency: vs, days }, { revalidate: 600 });
}

/* ---------- Onchain (GeckoTerminal) data on Solana ---------- */

/** Prices in USD for up to 30 Solana mint addresses, including long-tail tokens */
export function onchainTokenPrices(mints: string[]) {
  return cg<{ data: { attributes: { token_prices: Record<string, string> } } }>(
    `/onchain/simple/networks/${SOLANA_NETWORK}/token_price/${mints.join(",")}`,
    { include_market_cap: true, include_total_reserve_in_usd: true },
    { revalidate: 10 },
  );
}

export type OnchainTokenInfo = {
  data: {
    attributes: {
      address: string;
      name: string;
      symbol: string;
      image_url: string | null;
      gt_score: number | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      holders?: { count: number | null; distribution_percentage?: Record<string, string | null> } | null;
    };
  };
};

/** Token info: name, logo, GeckoTerminal score, mint/freeze authority, holder distribution */
export function onchainTokenInfo(mint: string) {
  return cg<OnchainTokenInfo>(`/onchain/networks/${SOLANA_NETWORK}/tokens/${mint}/info`, {}, { revalidate: 300 });
}

export type OnchainPools = {
  data: { attributes: { name: string; reserve_in_usd: string; volume_usd: { h24: string } } }[];
};

/** Top pools for a token: used to judge liquidity before accepting it */
export function onchainTokenPools(mint: string) {
  return cg<OnchainPools>(`/onchain/networks/${SOLANA_NETWORK}/tokens/${mint}/pools`, { page: 1 }, { revalidate: 60 });
}

/* ---------- Real-world assets (tokenized stocks and gold) ---------- */

export function rwaList() {
  return cg<unknown>("/rwas/list", {}, { revalidate: 3600 });
}

export function rwaMarkets(query: Record<string, string> = {}) {
  return cg<unknown>("/rwas/markets", query, { revalidate: 120 });
}

export function rwaDetail(id: string) {
  return cg<unknown>(`/rwas/${id}`, {}, { revalidate: 600 });
}
