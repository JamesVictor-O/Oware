import { errorResponse } from "@/lib/api";
import { requireProfile } from "@/lib/db/session";
import { supabase } from "@/lib/db/server";

export type ActivityRow = {
  id: string;
  kind: "in" | "out" | "sow";
  /** USDC, as a display number (the ledger stores exact base units) */
  usd: number;
  title: string;
  detail: string | null;
  token: string | null;
  split: Record<string, number> | null;
  stocksWaiting: boolean;
  signature: string | null;
  at: string;
};

export type ActivityResponse = {
  rows: ActivityRow[];
  stats: {
    todayIn: number;
    todayOut: number;
    monthIn: number;
    monthOut: number;
    monthCount: number;
    lastMonthIn: number;
  };
};

const usd = (units: string | number) => Number(units) / 1_000_000;

/** GET /api/activity → the receiver's latest activity and this month's totals (PRD DB-1) */
export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request);
    const now = new Date();
    const lastMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const [{ data: latest, error: e1 }, { data: recent, error: e2 }] = await Promise.all([
      supabase()
        .from("activity")
        .select("*")
        .eq("privy_user_id", profile.privy_user_id)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase()
        .from("activity")
        .select("kind, amount_usdc, created_at")
        .eq("privy_user_id", profile.privy_user_id)
        .gte("created_at", lastMonthStart.toISOString()),
    ]);
    if (e1) throw e1;
    if (e2) throw e2;

    const stats = { todayIn: 0, todayOut: 0, monthIn: 0, monthOut: 0, monthCount: 0, lastMonthIn: 0 };
    for (const r of recent ?? []) {
      const at = new Date(r.created_at as string);
      const v = usd(r.amount_usdc as number);
      if (at >= monthStart) {
        if (r.kind === "in") {
          stats.monthIn += v;
          stats.monthCount++;
        }
        if (r.kind === "out") stats.monthOut += v;
        if (at >= dayStart) {
          if (r.kind === "in") stats.todayIn += v;
          if (r.kind === "out") stats.todayOut += v;
        }
      } else if (r.kind === "in") stats.lastMonthIn += v;
    }

    const rows: ActivityRow[] = (latest ?? []).map((r) => ({
      id: r.id,
      kind: r.kind,
      usd: usd(r.amount_usdc),
      title: r.title,
      detail: r.detail,
      token: r.token_symbol,
      split: r.split,
      stocksWaiting: r.stocks_waiting,
      signature: r.signature,
      at: r.created_at,
    }));

    return Response.json({ rows, stats } satisfies ActivityResponse);
  } catch (e) {
    return errorResponse(e);
  }
}
