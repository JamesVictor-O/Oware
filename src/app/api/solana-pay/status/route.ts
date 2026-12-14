import { z } from "zod";
import { errorResponse } from "@/lib/api";
import { sweepRequests } from "@/lib/checkout/request";
import { supabase } from "@/lib/db/server";
import { requireProfile } from "@/lib/db/session";

const Query = z.object({ invoice: z.string().regex(/^inv-[0-9a-f]{8}$/, "That invoice link isn't valid.") });

/**
 * GET /api/solana-pay/status?invoice=… → { paid }
 * Polled by the receiver's share sheet: looks for Solana Pay payments of this invoice and records them.
 */
export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request);
    const { invoice } = Query.parse(Object.fromEntries(new URL(request.url).searchParams));
    await sweepRequests({ privyUserId: profile.privy_user_id, invoiceId: invoice });
    const { data, error } = await supabase()
      .from("invoices")
      .select("paid_at")
      .eq("id", invoice)
      .eq("privy_user_id", profile.privy_user_id)
      .maybeSingle();
    if (error) throw error;
    return Response.json({ paid: !!data?.paid_at });
  } catch (e) {
    return errorResponse(e);
  }
}
