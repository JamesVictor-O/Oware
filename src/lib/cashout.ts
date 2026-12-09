/**
 * Cash out (PRD: CA-1, CA-2). Pure functions, safe on client and server.
 * Anything that moves funds is in USDC base units (bigint, 6 decimals).
 */

const UNIT = BigInt(1_000_000);

/** Local amount → USDC base units at a local-per-dollar rate, rounded down to a whole unit. */
export function localToUsdcUnits(
  amountLocal: number,
  localPerUsd: number,
): bigint {
  if (!(amountLocal > 0) || !(localPerUsd > 0)) return BigInt(0);
  return BigInt(Math.floor((amountLocal / localPerUsd) * 1_000_000));
}

/** USDC base units → local amount, for display only. */
export function usdcUnitsToLocal(units: bigint, localPerUsd: number): number {
  const whole = Number(units / UNIT);
  const frac = Number(units % UNIT) / 1_000_000;
  return (whole + frac) * localPerUsd;
}

export type CashOutPlan =
  | { ok: true; fromSpend: bigint; fromDollars: bigint }
  | { ok: false; reason: string; available: bigint };

/**
 * CA-2: take from Spend first, then Dollars. Stocks and gold are never sold to cash out,
 * so a stock token is never sold at a discount.
 */
export function planCashOut(
  want: bigint,
  spend: bigint,
  dollars: bigint,
): CashOutPlan {
  const available = spend + dollars;
  if (want <= BigInt(0))
    return {
      ok: false,
      reason: "Enter how much you want to cash out.",
      available,
    };
  if (want > available) {
    return {
      ok: false,
      reason:
        "That's more than you have in Spend and Dollars. Stocks and gold stay invested.",
      available,
    };
  }
  const fromSpend = want < spend ? want : spend;
  return { ok: true, fromSpend, fromDollars: want - fromSpend };
}

/** CA-1: label the off-ramp rate against the market rate. Within `tolerancePct` counts as fair. */
export function rateLabel(offRamp: number, market: number, tolerancePct = 1) {
  const gapPct = ((market - offRamp) / market) * 100;
  return gapPct <= tolerancePct
    ? { fair: true as const, gapPct, text: "Fair" }
    : {
        fair: false as const,
        gapPct,
        text: `${gapPct.toFixed(1)}% below market`,
      };
}

/**
 * Until an off-ramp partner is connected (CA-3), the sandbox quotes the market rate
 * minus a typical off-ramp spread. Replace with the partner's live quote.
 */
export const SANDBOX_SPREAD_PCT = 0.6;
export const sandboxOffRampRate = (market: number) => market * (1 - SANDBOX_SPREAD_PCT / 100);
