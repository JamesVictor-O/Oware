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

export type OnchainPrices = {
  data: {
    attributes: {
      token_prices: Record<string, string>;
      h24_price_change_percentage?: Record<string, string | null>;
      total_reserve_in_usd?: Record<string, string | null>;
    };
  };
};

/** Prices in USD for up to 100 Solana mint addresses (Analyst plan), including long-tail tokens */
export function onchainTokenPrices(mints: string[]) {
  return cg<OnchainPrices>(
    `/onchain/simple/networks/${SOLANA_NETWORK}/token_price/${mints.join(",")}`,
    { include_market_cap: true, include_total_reserve_in_usd: true, include_24hr_price_change: true },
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
      /** "yes" or "no" */
      mint_authority?: string | null;
      /** "yes" or "no" */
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

export type RwaAssetType = "stock" | "commodity" | "etf";

export type RwaListItem = { id: string; symbol: string; name: string; asset_type: RwaAssetType };

export function rwaList(asset_type?: RwaAssetType) {
  return cg<RwaListItem[]>("/rwas/list", { asset_type }, { revalidate: 3600 });
}

export type RwaMarket = RwaListItem & {
  image?: string;
  tokenized_market_data?: { current_price: number | null; market_cap: number | null; total_volume: number | null };
};

export function rwaMarkets(query: { asset_type?: RwaAssetType; ids?: string; order?: string; per_page?: number } = {}) {
  return cg<RwaMarket[]>("/rwas/markets", query, { revalidate: 300 });
}

export type RwaDetail = RwaListItem & {
  tokens?: {
    id: string;
    symbol: string;
    name: string;
    platforms: Record<string, string>;
    issuer_details?: { id: string; name: string };
  }[];
};

/** Metadata and the tokens tracking an RWA, with each token's contract address per chain */
export function rwaDetail(id: string) {
  return cg<RwaDetail>(`/rwas/${id}`, { tokens: true }, { revalidate: 3600 });
}
