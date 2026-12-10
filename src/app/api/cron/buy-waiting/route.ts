import { errorResponse } from "@/lib/api";
import { buyWaitingFor } from "@/lib/buying";
import { supabase } from "@/lib/db/server";

/**
 * GET /api/cron/buy-waiting: after the US market opens, retries every waiting stock and gold slice (SP-3).
 * Run by Vercel Cron (vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    const { data, error } = await supabase()
      .from("pit_balances")
      .select("privy_user_id, pit, usdc_units")
      .in("pit", ["stocks", "gold"])
      .gt("usdc_units", 0);
    if (error) throw error;
    const users = [...new Set((data ?? []).map((r) => r.privy_user_id as string))];
    for (const id of users) await buyWaitingFor(id);
    return Response.json({ checked: users.length });
  } catch (e) {
    return errorResponse(e);
  }
}
