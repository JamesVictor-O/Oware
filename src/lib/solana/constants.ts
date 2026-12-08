/** Mainnet USDC mint. Every Oware payment settles in this token. */
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;

/** Jupiter swap API (exact-output quotes deliver an exact USDC amount). Confirm on day 1. */
export const JUPITER_API = process.env.NEXT_PUBLIC_JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";

/**
 * Tokenized stocks and gold to buy for the pits. Fill in on day 1 after checking
 * /rwas/list and liquidity. Leave empty until confirmed: never guess a mint address.
 */
export const PIT_ASSETS: { stocks: string | null; gold: string | null } = {
  stocks: process.env.NEXT_PUBLIC_STOCKS_MINT || null,
  gold: process.env.NEXT_PUBLIC_GOLD_MINT || null,
};
