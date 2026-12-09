/**
 * SAMPLE DATA for the UI while live wiring is built. Replace with real data
 * (vault balances, CoinGecko rates, payments from the database) before the demo.
 * Amounts are in NGN; the dashboard converts them with the rates below.
 */
import type { PitId } from "./split";

export const SAMPLE_USER = {
  name: "Tolu Adeyemi",
  initials: "TA",
  handle: "tolu",
  home: "ngn",
};

/** Sample NGN → other rates. Live values come from /api/rates. */
export const SAMPLE_FX: Record<
  string,
  { rate: number; name: string; move: string }
> = {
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

export type Activity = {
  id: string;
  who: string;
  what: string;
  ngn: number;
  kind: "in" | "out" | "sow";
  when: string;
  day: "Today" | "Yesterday" | "Earlier";
};

export const SAMPLE_ACTIVITY: Activity[] = [
  {
    id: "a1",
    who: "Northside Studio, London",
    what: "Paid £136.40 in BONK · sown 4 ways",
    ngn: 250_000,
    kind: "in",
    when: "11:42",
    day: "Today",
  },
  {
    id: "a2",
    who: "Cash out to GTBank ••4821",
    what: "From Spend · at the market rate",
    ngn: 45_000,
    kind: "out",
    when: "09:15",
    day: "Today",
  },
  {
    id: "a3",
    who: "Accra Brewing Co.",
    what: "Paid in SOL · sown 4 ways",
    ngn: 310_000,
    kind: "in",
    when: "16:20",
    day: "Yesterday",
  },
  {
    id: "a4",
    who: "Bought US stocks",
    what: "S&P 500 token · waited for a fair price",
    ngn: 18_000,
    kind: "sow",
    when: "6 Dec",
    day: "Earlier",
  },
  {
    id: "a5",
    who: "Bought gold",
    what: "Tokenized gold · at the market price",
    ngn: 31_000,
    kind: "sow",
    when: "6 Dec",
    day: "Earlier",
  },
  {
    id: "a6",
    who: "KL Studio, Kuala Lumpur",
    what: "Paid RM96.00 in USDC · sown 4 ways",
    ngn: 310_000,
    kind: "in",
    when: "5 Dec",
    day: "Earlier",
  },
  {
    id: "a7",
    who: "Cash out to Opay ••1190",
    what: "From Spend · at the market rate",
    ngn: 120_000,
    kind: "out",
    when: "3 Dec",
    day: "Earlier",
  },
  {
    id: "a8",
    who: "Lagos Film Lab",
    what: "Paid $82.00 in JUP · sown 4 ways",
    ngn: 118_000,
    kind: "in",
    when: "1 Dec",
    day: "Earlier",
  },
];

/** Market price of one dollar in naira. Live value comes from /api/rates. */
export const SAMPLE_USD_NGN = 1_450;

/** The off-ramp pays slightly under market; Oware shows the gap (CA-1). */
export const SAMPLE_OFFRAMP_NGN = 1_441.3;

export const SAMPLE_BANKS = [
  { id: "gtb", name: "GTBank", mask: "4821", holder: "Tolu Adeyemi" },
  { id: "opay", name: "Opay", mask: "1190", holder: "Tolu Adeyemi" },
];

export type Received = {
  id: string;
  from: string;
  place: string;
  paid: string;
  token: string;
  ngn: number;
  when: string;
  /** Stocks slice waiting in dollars until the market opens at a fair price (SP-3) */
  stocksWaiting?: boolean;
};

export const SAMPLE_RECEIVED: Received[] = [
  {
    id: "r1",
    from: "Northside Studio",
    place: "London",
    paid: "£136.40",
    token: "BONK",
    ngn: 250_000,
    when: "Today, 11:42",
    stocksWaiting: true,
  },
  {
    id: "r2",
    from: "Accra Brewing Co.",
    place: "Accra",
    paid: "₵2,480",
    token: "SOL",
    ngn: 310_000,
    when: "Yesterday, 16:20",
  },
  {
    id: "r3",
    from: "KL Studio",
    place: "Kuala Lumpur",
    paid: "RM96.00",
    token: "USDC",
    ngn: 310_000,
    when: "5 Dec, 10:05",
  },
  {
    id: "r4",
    from: "Lagos Film Lab",
    place: "Lagos",
    paid: "$82.00",
    token: "JUP",
    ngn: 118_000,
    when: "1 Dec, 14:48",
  },
];

export type InvoiceLink = {
  id: string;
  note: string;
  ngn: number;
  status: "waiting" | "paid" | "expired";
  created: string;
  expires?: string;
};

export const SAMPLE_LINKS: InvoiceLink[] = [
  {
    id: "inv-014",
    note: "Brand identity · invoice #014",
    ngn: 50_000,
    status: "waiting",
    created: "Today",
    expires: "15 Dec",
  },
  {
    id: "inv-013",
    note: "Website refresh · Northside",
    ngn: 250_000,
    status: "paid",
    created: "2 Dec",
  },
  {
    id: "inv-012",
    note: "Label design · Accra Brewing",
    ngn: 310_000,
    status: "paid",
    created: "28 Nov",
  },
  {
    id: "inv-011",
    note: "Pitch deck · draft",
    ngn: 80_000,
    status: "expired",
    created: "12 Nov",
    expires: "19 Nov",
  },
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
    reason:
      "3 wallets hold 71% of it and there isn't enough trading to swap it at a fair price.",
  },
];
