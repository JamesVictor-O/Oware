/** Checkout API shapes. Client-safe: no server imports. */

export type PayerToken = {
  mint: string;
  symbol: string;
  logo: string | null;
  /** Display numbers only; the server recomputes exact base units when building */
  balance: number;
  needed: number;
  usdPrice: number;
  usdValue: number;
  /** The wallet holds enough of it for this payment */
  enough: boolean;
  /** Passed the liquidity and safety checks (CO-3) */
  ok: boolean;
  reason?: string;
};

export type QuoteResponse = {
  receiver: { handle: string; currency: string };
  invoice: { id: string; note: string } | null;
  /** What the receiver gets, in their currency */
  amount: number;
  currency: string;
  /** Exact USDC base units the receiver gets (bigint as a string) */
  usdcUnits: string;
  /** What that costs the payer in their own currency */
  payer: { currency: string; amount: number };
  /** Present once a wallet is connected */
  wallet: { tokens: PayerToken[]; feeProblem: string | null } | null;
  lockSeconds: number;
  at: number;
};

export type BuildRequest = {
  handle: string;
  invoice?: string;
  amount?: number;
  payerCurrency: string;
  wallet: string;
  mint: string;
};

export type BuildResponse = {
  checkoutId: string;
  /** Unsigned v0 transaction, base64 wire format */
  transaction: string;
  payer: { currency: string; amount: number };
  spend: { symbol: string; amount: number };
};

export type ConfirmResponse =
  | { status: "paid"; signature: string; explorer: string; amount: number; currency: string }
  | { status: "pending" };

export type DirectRequest = Omit<BuildRequest, "wallet" | "mint">;

/** "Pay without connecting": send exactly `amountText` USDC to `address`, or scan `solanaPay`. */
export type DirectResponse = {
  checkoutId: string;
  address: string;
  /** Exact USDC to send, as a decimal string (e.g. "36.630412") */
  amountText: string;
  /** Solana Pay transfer request: the wallet sends the exact USDC, no connect step */
  solanaPay: string;
  /** Solana Pay transaction request: the wallet shares its address, then pays with any accepted token. Null where wallets can't reach the server (localhost). */
  anyTokenPay: string | null;
  payer: { currency: string; amount: number };
  expiresAt: string;
};

export type DirectStatus =
  | { status: "open"; expiresAt: string }
  | { status: "paid"; signature: string; explorer: string; amount: number; currency: string };

export const explorerTx = (signature: string) => `https://explorer.solana.com/tx/${signature}`;
