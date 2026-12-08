/**
 * The split: every payment is sown into four pits (PRD: SP-1 to SP-3).
 * Pure functions, safe on client and server, easy to unit-test.
 */

export type PitId = "spend" | "dollars" | "stocks" | "gold";

export type SplitRule = Record<PitId, number>; // percentages, must total 100

export const DEFAULT_SPLIT: SplitRule = { spend: 60, dollars: 15, stocks: 15, gold: 10 };

export const PITS: { id: PitId; name: string; hint: string }[] = [
  { id: "spend", name: "Spend", hint: "Ready to cash out" },
  { id: "dollars", name: "Dollars", hint: "Held as USDC" },
  { id: "stocks", name: "US stocks", hint: "Bought at fair prices" },
  { id: "gold", name: "Gold", hint: "Bought at market price" },
];

export function validateSplit(rule: SplitRule) {
  const total = Object.values(rule).reduce((a, b) => a + b, 0);
  if (Object.values(rule).some((v) => v < 0)) return "Percentages can't be negative.";
  if (total !== 100) return `Your split adds up to ${total}%. It needs to be 100%.`;
  return null;
}

/** Splits a USDC amount (in base units, 6 decimals) without losing a single unit to rounding. */
export function splitAmount(totalUnits: bigint, rule: SplitRule): Record<PitId, bigint> {
  const ids = PITS.map((p) => p.id);
  const out = {} as Record<PitId, bigint>;
  let given = BigInt(0);
  ids.forEach((id, i) => {
    const part = i === ids.length - 1 ? totalUnits - given : (totalUnits * BigInt(rule[id])) / BigInt(100);
    out[id] = part;
    given += part;
  });
  return out;
}

/**
 * Fair-price rule for stock tokens (SP-3): buy only while the US market is open
 * and the token trades within `maxPremiumPct` of the real stock price.
 */
export function stockBuyDecision({
  tokenPrice,
  referencePrice,
  marketOpen,
  maxPremiumPct = 0.5,
}: {
  tokenPrice: number;
  referencePrice: number;
  marketOpen: boolean;
  maxPremiumPct?: number;
}): { buy: true } | { buy: false; reason: string; premiumPct: number } {
  const premiumPct = ((tokenPrice - referencePrice) / referencePrice) * 100;
  if (!marketOpen) return { buy: false, reason: "US market is closed", premiumPct };
  if (premiumPct > maxPremiumPct) return { buy: false, reason: `Token is ${premiumPct.toFixed(1)}% overpriced`, premiumPct };
  return { buy: true };
}

/** Regular US session, 9:30–16:00 New York time, Monday–Friday (holidays not handled yet). */
export function isUsMarketOpen(now = new Date()) {
  const ny = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const day = ny.getDay();
  const minutes = ny.getHours() * 60 + ny.getMinutes();
  return day >= 1 && day <= 5 && minutes >= 570 && minutes < 960;
}
