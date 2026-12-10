/** Mainnet USDC mint. Every Oware payment settles in this token. */
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;

/** Wrapped SOL. Jupiter wraps and unwraps native SOL for us. */
export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const SOL_DECIMALS = 9;

/**
 * Tokenized stocks and gold to buy for the pits. Fill in on day 1 after checking
 * /rwas/list and liquidity. Leave empty until confirmed: never guess a mint address.
 */
export const PIT_ASSETS: { stocks: string | null; gold: string | null } = {
  stocks: process.env.NEXT_PUBLIC_STOCKS_MINT || null,
  gold: process.env.NEXT_PUBLIC_GOLD_MINT || null,
};
