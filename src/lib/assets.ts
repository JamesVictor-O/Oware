import "server-only";
import { onchainTokenPrices, rwaDetail, rwaMarkets, type RwaAssetType } from "./coingecko/endpoints";

/** CoinGecko's platform key for Solana in token `platforms` maps */
const SOLANA_PLATFORM = "solana";

export type AssetCandidate = {
  rwa: { id: string; name: string; symbol: string; type: RwaAssetType };
  token: { id: string; name: string; symbol: string; issuer: string | null };
  mint: string;
  priceUsd: number | null;
  /** Liquidity across the token's pools, from GeckoTerminal */
  liquidityUsd: number | null;
};

/**
 * PRD SP-4: which tokenized stock or gold token to buy. Takes the biggest RWAs of a type
 * by tokenized market cap, keeps their tokens that live on Solana, and prices them onchain
 * so the one with the deepest market can be chosen. Mints come from CoinGecko, never typed in.
 */
export async function assetCandidates(type: RwaAssetType, top = 8): Promise<AssetCandidate[]> {
  const markets = await rwaMarkets({ asset_type: type, order: "market_cap_desc", per_page: top });
  const details = await Promise.all(markets.map((m) => rwaDetail(m.id).catch(() => null)));

  const found: Omit<AssetCandidate, "priceUsd" | "liquidityUsd">[] = [];
  for (const d of details) {
    for (const t of d?.tokens ?? []) {
      const mint = t.platforms?.[SOLANA_PLATFORM];
      if (!d || !mint) continue;
      found.push({
        rwa: { id: d.id, name: d.name, symbol: d.symbol, type: d.asset_type },
        token: { id: t.id, name: t.name, symbol: t.symbol, issuer: t.issuer_details?.name ?? null },
        mint,
      });
    }
  }
  if (!found.length) return [];

  const prices = (await onchainTokenPrices(found.map((f) => f.mint).slice(0, 100))).data.attributes;
  const num = (v: string | null | undefined) => (v == null || v === "" ? null : Number(v));
  return found
    .map((f) => ({
      ...f,
      priceUsd: num(prices.token_prices[f.mint]),
      liquidityUsd: num(prices.total_reserve_in_usd?.[f.mint]),
    }))
    .sort((a, b) => (b.liquidityUsd ?? -1) - (a.liquidityUsd ?? -1));
}
