import "server-only";
import { onchainTokenInfo, onchainTokenPrices } from "@/lib/coingecko/endpoints";
import type { Profile } from "@/lib/profile";
import { tokenBalances, toNumber } from "@/lib/solana/balances";
import { PIT_ASSETS, USDC_MINT } from "@/lib/solana/constants";
import { usdRates, type Fx } from "@/lib/fx";

export type HeldAsset = {
  mint: string;
  symbol: string;
  amount: number;
  priceUsd: number | null;
  change24h: number | null;
};

export type Portfolio = {
  wallet: string;
  /** Value of each pit in US dollars; the client converts with `fx` */
  pits: {
    spend: { usd: number; usdc: string };
    dollars: { usd: number; usdc: string };
    stocks: { usd: number; asset: HeldAsset | null };
    gold: { usd: number; asset: HeldAsset | null };
  };
  totalUsd: number;
  /** How stocks and gold moved in the last 24h, weighted by what's held (percent) */
  growing24h: number | null;
  fx: Fx;
  at: number;
};

async function symbolOf(mint: string) {
  try {
    return (await onchainTokenInfo(mint)).data.attributes.symbol;
  } catch {
    return "token";
  }
}

/**
 * PRD DB-1: what each pit is worth right now.
 * Balances come from the receiver's wallet on Solana, prices from CoinGecko.
 * Spend and Dollars are both held as USDC; until the vault program keeps them apart,
 * the USDC balance is divided between them in the ratio of the receiver's split.
 */
export async function portfolioFor(profile: Profile): Promise<Portfolio> {
  const mints = [PIT_ASSETS.stocks, PIT_ASSETS.gold].filter((m): m is string => !!m);
  const [balances, fx, prices] = await Promise.all([
    tokenBalances(profile.wallet_address),
    usdRates(),
    mints.length ? onchainTokenPrices([USDC_MINT, ...mints]).then((r) => r.data.attributes) : null,
  ]);

  const price = (mint: string) => {
    const v = prices?.token_prices[mint];
    return v ? Number(v) : null;
  };

  // USDC: split between Spend and Dollars by the receiver's ratio, in exact base units
  const usdc = balances.get(USDC_MINT)?.units ?? BigInt(0);
  const { spend, dollars } = profile.split;
  const spendUnits = spend + dollars > 0 ? (usdc * BigInt(spend)) / BigInt(spend + dollars) : usdc;
  const dollarsUnits = usdc - spendUnits;
  const usdcPrice = price(USDC_MINT) ?? 1;

  async function held(mint: string | null): Promise<HeldAsset | null> {
    if (!mint) return null;
    const b = balances.get(mint);
    const ch = prices?.h24_price_change_percentage?.[mint];
    return {
      mint,
      symbol: await symbolOf(mint),
      amount: b ? toNumber(b.units, b.decimals) : 0,
      priceUsd: price(mint),
      change24h: ch == null ? null : Number(ch),
    };
  }
  const [stocks, gold] = await Promise.all([held(PIT_ASSETS.stocks), held(PIT_ASSETS.gold)]);
  const value = (a: HeldAsset | null) => (a?.priceUsd ? a.amount * a.priceUsd : 0);

  const pits = {
    spend: { usd: toNumber(spendUnits, 6) * usdcPrice, usdc: spendUnits.toString() },
    dollars: { usd: toNumber(dollarsUnits, 6) * usdcPrice, usdc: dollarsUnits.toString() },
    stocks: { usd: value(stocks), asset: stocks },
    gold: { usd: value(gold), asset: gold },
  };

  const invested = pits.stocks.usd + pits.gold.usd;
  const growing24h =
    invested > 0
      ? ((stocks?.change24h ?? 0) * pits.stocks.usd + (gold?.change24h ?? 0) * pits.gold.usd) / invested
      : null;

  return {
    wallet: profile.wallet_address,
    pits,
    totalUsd: pits.spend.usd + pits.dollars.usd + invested,
    growing24h,
    fx,
    at: Date.now(),
  };
}
