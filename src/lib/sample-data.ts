/**
 * SAMPLE DATA for the UI while live wiring is built. Replace with real data
 * (vault balances, CoinGecko rates, payments from the database) before the demo.
 * Amounts are in NGN; the dashboard converts them with the rates below.
 */
import type { PitId } from "./split";

export const SAMPLE_USER = { name: "Tolu Adeyemi", initials: "TA", handle: "tolu", home: "ngn" };

/** Sample NGN → other rates. Live values come from /api/rates. */
export const SAMPLE_FX: Record<string, { rate: number; name: string; move: string }> = {
  ngn: { rate: 1, name: "Naira", move: "−6.1%" },
  ghs: { rate: 0.008, name: "Cedi", move: "−2.4%" },
  kes: { rate: 0.084, name: "Shilling", move: "−0.8%" },
};

export const SAMPLE_PITS: Record<PitId, { ngn: number; note: string }> = {
  spend: { ngn: 320_000, note: "Ready to cash out" },
  dollars: { ngn: 1_240_000, note: "Held as 855 USDC" },
  stocks: { ngn: 2_180_500, note: "S&P 500 · bought at fair prices" },
  gold: { ngn: 1_072_000, note: "Tokenized gold · up 3.1%" },
};

export type Activity = { id: string; who: string; what: string; ngn: number; kind: "in" | "out" | "sow"; when: string };

export const SAMPLE_ACTIVITY: Activity[] = [
  { id: "a1", who: "Northside Studio, London", what: "Paid £136.40 in BONK · sown 4 ways", ngn: 250_000, kind: "in", when: "Today, 11:42" },
  { id: "a2", who: "Cash out to GTBank ••4821", what: "From Spend · at the market rate", ngn: 45_000, kind: "out", when: "Today, 09:15" },
  { id: "a3", who: "Accra Brewing Co.", what: "Paid in SOL · sown 4 ways", ngn: 310_000, kind: "in", when: "Yesterday" },
  { id: "a4", who: "Bought US stocks", what: "S&P 500 token · waited for a fair price", ngn: 18_000, kind: "sow", when: "6 Dec" },
];

export const SAMPLE_CLIENTS = [
  { initials: "NS", name: "Northside", color: "bg-board text-clay" },
  { initials: "AB", name: "Accra Brew", color: "bg-gold text-soil" },
  { initials: "KL", name: "KL Studio", color: "bg-stocks text-clay" },
];

export const SAMPLE_INVOICE = {
  handle: "tolu",
  business: "Tolu Adeyemi Design",
  note: "Brand identity · invoice #014",
  amountNgn: 50_000,
  payerAmount: "£24.10",
};

export const SAMPLE_PAYER_TOKENS = [
  { symbol: "USDC", amount: "30.62 USDC", ok: true },
  { symbol: "SOL", amount: "0.218 SOL", ok: true },
  { symbol: "BONK", amount: "1.40M BONK", ok: true },
  {
    symbol: "MOONCAT",
    amount: "Not accepted",
    ok: false,
    reason: "3 wallets hold 71% of it and there isn't enough trading to swap it at a fair price.",
  },
];
