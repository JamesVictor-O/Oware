import "server-only";
import { onchainTokenInfo, onchainTokenPrices } from "@/lib/coingecko/endpoints";
import { pitLedger, reconcile } from "@/lib/pits";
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
    /** `waitingUsdc`: the pit's share of payments still held as USDC, waiting to be bought (SP-3) */
    stocks: { usd: number; asset: HeldAsset | null; waitingUsdc: string };
    gold: { usd: number; asset: HeldAsset | null; waitingUsdc: string };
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
 * Every pit starts as USDC in the same wallet, so the pit ledger (SP-2) says which pit each
 * dollar belongs to; it's lined up with the wallet's real USDC balance by `reconcile`.
 */
export async function portfolioFor(profile: Profile): Promise<Portfolio> {
  const mints = [PIT_ASSETS.stocks, PIT_ASSETS.gold].filter((m): m is string => !!m);
  const [balances, ledger, fx, prices] = await Promise.all([
    tokenBalances(profile.wallet_address),
    pitLedger(profile.privy_user_id),
    usdRates(),
    mints.length ? onchainTokenPrices([USDC_MINT, ...mints]).then((r) => r.data.attributes) : null,
  ]);

  const price = (mint: string) => {
    const v = prices?.token_prices[mint];
    return v ? Number(v) : null;
  };

  // USDC: each pit's share comes from the ledger, in exact base units
  const usdc = reconcile(ledger, balances.get(USDC_MINT)?.units ?? BigInt(0));
  const usdcPrice = price(USDC_MINT) ?? 1;
  const usdcUsd = (units: bigint) => toNumber(units, 6) * usdcPrice;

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
    spend: { usd: usdcUsd(usdc.spend), usdc: usdc.spend.toString() },
    dollars: { usd: usdcUsd(usdc.dollars), usdc: usdc.dollars.toString() },
    stocks: { usd: value(stocks) + usdcUsd(usdc.stocks), asset: stocks, waitingUsdc: usdc.stocks.toString() },
    gold: { usd: value(gold) + usdcUsd(usdc.gold), asset: gold, waitingUsdc: usdc.gold.toString() },
  };

  // Only bought tokens move with the market; waiting USDC doesn't
  const bought = value(stocks) + value(gold);
  const growing24h =
    bought > 0 ? ((stocks?.change24h ?? 0) * value(stocks) + (gold?.change24h ?? 0) * value(gold)) / bought : null;

  return {
    wallet: profile.wallet_address,
    pits,
    totalUsd: pits.spend.usd + pits.dollars.usd + pits.stocks.usd + pits.gold.usd,
    growing24h,
    fx,
    at: Date.now(),
  };
}
