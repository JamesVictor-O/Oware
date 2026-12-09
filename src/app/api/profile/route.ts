import { errorResponse } from "@/lib/api";
import { UNIQUE_VIOLATION, supabase } from "@/lib/db/server";
import { getUserWallet, verifyRequest } from "@/lib/privy/server";
import { ProfileInput } from "@/lib/profile";
import { profileByUser } from "@/lib/db/profiles";

/**
 * POST /api/profile { handle, home_currency, split } → { profile }
 * Creates or updates the signed-in user's profile. The wallet address comes from
 * Privy on the server, never from the request body.
 */
export async function POST(request: Request) {
  try {
    const { userId } = await verifyRequest(request);
    const input = ProfileInput.parse(await request.json().catch(() => ({})));

    const wallet = await getUserWallet(userId);
    if (!wallet) {
      return Response.json(
        { error: "Your account is still being set up. Wait a moment and try again.", retry: true },
        { status: 409 },
      );
    }

    const { data, error } = await supabase()
      .from("profiles")
      .upsert(
        { privy_user_id: userId, wallet_address: wallet.address, ...input },
        { onConflict: "privy_user_id" },
      )
      .select("*")
      .single();

    if (error?.code === UNIQUE_VIOLATION) {
      return Response.json({ error: "Someone just claimed that link. Pick another." }, { status: 409 });
    }
    if (error) throw error;
    return Response.json({ profile: data });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * PATCH /api/profile { handle?, home_currency?, split? } → { profile }
 * Changes part of the signed-in user's profile (Settings and the split editor).
 */
export async function PATCH(request: Request) {
  try {
    const { userId } = await verifyRequest(request);
    const changes = ProfileInput.partial().parse(await request.json().catch(() => ({})));
    if (!(await profileByUser(userId))) {
      return Response.json({ error: "Finish setting up your link first." }, { status: 404 });
    }
    const { data, error } = await supabase()
      .from("profiles")
      .update(changes)
      .eq("privy_user_id", userId)
      .select("*")
      .single();
    if (error?.code === UNIQUE_VIOLATION) {
      return Response.json({ error: "That link is taken. Pick another." }, { status: 409 });
    }
    if (error) throw error;
    return Response.json({ profile: data });
  } catch (e) {
    return errorResponse(e);
  }
}
