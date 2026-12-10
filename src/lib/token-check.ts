import "server-only";
import { onchainTokenInfo, onchainTokenPools } from "./coingecko/endpoints";
import { USDC_MINT } from "./solana/constants";

/**
 * Decides whether Oware accepts a token at checkout (PRD: CO-3).
 * Every rule returns a plain-English reason, because the payer sees it.
 * Thresholds are starting values: tune them on day 1 with real tokens.
 */
export const RULES = {
  minLiquidityUsd: 50_000, // across the token's top pools
  maxTop10HolderShare: 60, // percent of supply held by the top 10 wallets
};

export type TokenVerdict =
  | { ok: true; symbol: string; logo: string | null; liquidityUsd: number }
  | { ok: false; symbol: string; logo: string | null; reason: string };

/**
 * GeckoTerminal reports authorities as "yes" / "no" (verified live: BONK and JUP "no", USDC "yes").
 * An address string also means an authority exists. Anything else (null, "no", "") means it can't.
 */
export function canFreeze(value: string | null | undefined) {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v !== "no" && v !== "none" && v !== "false";
}

export async function checkToken(mint: string): Promise<TokenVerdict> {
  if (mint === USDC_MINT) return { ok: true, symbol: "USDC", logo: null, liquidityUsd: Infinity };

  const [info, pools] = await Promise.all([onchainTokenInfo(mint), onchainTokenPools(mint)]);
  const a = info.data.attributes;
  const symbol = a.symbol ?? "this token";
  const logo = a.image_url && a.image_url !== "missing.png" ? a.image_url : null;

  const liquidityUsd = pools.data.reduce((sum, p) => sum + Number(p.attributes.reserve_in_usd || 0), 0);
  if (liquidityUsd < RULES.minLiquidityUsd) {
    return { ok: false, symbol, logo, reason: `There isn't enough trading for ${symbol} to swap it at a fair price.` };
  }

  if (canFreeze(a.freeze_authority)) {
    return { ok: false, symbol, logo, reason: `${symbol} can be frozen by its creator, so we can't accept it safely.` };
  }

  const top10 = Number(a.holders?.distribution_percentage?.top_10 ?? NaN);
  if (!Number.isNaN(top10) && top10 > RULES.maxTop10HolderShare) {
    return {
      ok: false,
      symbol,
      logo,
      reason: `10 wallets hold ${Math.round(top10)}% of ${symbol}, so its price could drop suddenly.`,
    };
  }

  return { ok: true, symbol, logo, liquidityUsd };
}
