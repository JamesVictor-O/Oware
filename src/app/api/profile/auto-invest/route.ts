import { z } from "zod";
import { errorResponse } from "@/lib/api";
import { supabase } from "@/lib/db/server";
import { getUserWallet, hasOwareSigner, verifyRequest } from "@/lib/privy/server";

const Body = z.object({ enabled: z.boolean() });

/**
 * POST /api/profile/auto-invest { enabled } → { auto_invest }
 * Turning it on only sticks once Privy confirms Oware's signer is on the wallet;
 * turning it off is always allowed.
 */
export async function POST(request: Request) {
  try {
    const { userId } = await verifyRequest(request);
    const { enabled } = Body.parse(await request.json().catch(() => ({})));

    if (enabled) {
      const wallet = await getUserWallet(userId);
      if (!wallet?.id || !(await hasOwareSigner(wallet.id))) {
        return Response.json(
          { error: "We couldn't confirm the permission. Please try again." },
          { status: 409 },
        );
      }
    }

    const { data, error } = await supabase()
      .from("profiles")
      .update({
        auto_invest: enabled,
        auto_invest_granted_at: enabled ? new Date().toISOString() : null,
      })
      .eq("privy_user_id", userId)
      .select("auto_invest")
      .maybeSingle();
    if (error) throw error;
    if (!data) return Response.json({ error: "Finish setting up your link first." }, { status: 404 });
    return Response.json(data);
  } catch (e) {
    return errorResponse(e);
  }
}
