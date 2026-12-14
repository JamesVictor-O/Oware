import { checkoutError } from "@/lib/checkout/respond";
import { requireProfile } from "@/lib/db/session";
import { recentWithdrawals, SANDBOX_BANKS } from "@/lib/withdraw";

/** GET /api/cashout → { banks, recent }: the receiver's sandbox banks and their last cash-outs */
export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request);
    return Response.json({
      banks: SANDBOX_BANKS[profile.home_currency] ?? [],
      recent: await recentWithdrawals(profile.privy_user_id),
    });
  } catch (e) {
    return checkoutError(e);
  }
}
