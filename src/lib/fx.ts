import "server-only";
import { LAUNCH_CURRENCIES } from "@/lib/currencies";
import { marketChart, simplePrice } from "@/lib/coingecko/endpoints";
import { supabase } from "@/lib/db/server";

export type Fx = Record<string, { perUsd: number; change24h: number | null }>;

const CODES = LAUNCH_CURRENCIES.map((c) => c.code);

/**
 * What one dollar (USDC) is worth in each launch currency, from CoinGecko /simple/price.
 * USDC is priced in each currency directly, then divided by its USD price so a tiny
 * de-peg doesn't skew the local figures.
 */
export async function usdRates(): Promise<Fx> {
  const data = await simplePrice(["usd-coin"], [...CODES, "usd"]);
  const usdc = data["usd-coin"];
  const usd = usdc?.usd || 1;
  const fx: Fx = { usd: { perUsd: 1, change24h: 0 } };
  for (const code of CODES) {
    const v = usdc?.[code];
    if (v) fx[code] = { perUsd: v / usd, change24h: usdc[`${code}_24h_change`] ?? null };
  }
  return fx;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Stores today's rate per currency (idempotent). Builds the GHS/KES history CoinGecko doesn't chart. */
export async function snapshotRates(fx?: Fx) {
  const rates = fx ?? (await usdRates());
  const rows = CODES.filter((c) => rates[c]).map((c) => ({ currency: c, day: today(), usd_rate: rates[c].perUsd }));
  const { error } = await supabase().from("fx_snapshots").upsert(rows, { onConflict: "currency,day" });
  if (error) throw error;
  return rows;
}

export type MonthFx = {
  currency: string;
  /** Change in what the local currency is worth in dollars over the window, in percent. Negative = it lost value. */
  vsUsdPct: number | null;
  from: { day: string; perUsd: number } | null;
  to: { day: string; perUsd: number } | null;
  points: { day: string; perUsd: number }[];
  source: "coingecko" | "snapshots";
};

/**
 * PRD DB-3: the local currency against the dollar over the last 30 days.
 * NGN comes from CoinGecko's chart; GHS and KES from Oware's own daily snapshots.
 */
export async function monthFx(currency: string): Promise<MonthFx> {
  let points: { day: string; perUsd: number }[];
  let source: MonthFx["source"];

  if (currency === "ngn") {
    const [chart, usdChart] = await Promise.all([marketChart("usd-coin", "ngn", 30), marketChart("usd-coin", "usd", 30)]);
    // Hourly points → the last one of each UTC day, divided by USDC's USD price at the same hour
    const usdAt = new Map(usdChart.prices.map(([t, v]) => [Math.round(t / 3_600_000), v]));
    const byDay = new Map<string, number>();
    for (const [t, v] of chart.prices) {
      const usd = usdAt.get(Math.round(t / 3_600_000)) || 1;
      byDay.set(new Date(t).toISOString().slice(0, 10), v / usd);
    }
    points = [...byDay].map(([day, perUsd]) => ({ day, perUsd }));
    source = "coingecko";
  } else {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await supabase()
      .from("fx_snapshots")
      .select("day, usd_rate")
      .eq("currency", currency)
      .gte("day", since)
      .order("day");
    if (error) throw error;
    points = (data ?? []).map((r) => ({ day: r.day as string, perUsd: Number(r.usd_rate) }));
    source = "snapshots";
  }

  const from = points[0] ?? null;
  const to = points.at(-1) ?? null;
  // A currency is worth 1/perUsd dollars; compare that at both ends
  const vsUsdPct = from && to && from.day !== to.day ? (from.perUsd / to.perUsd - 1) * 100 : null;
  return { currency, vsUsdPct, from, to, points, source };
}
