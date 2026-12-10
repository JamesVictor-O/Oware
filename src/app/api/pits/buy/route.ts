import { errorResponse } from "@/lib/api";
import { buyWaiting } from "@/lib/buying";
import { requireProfile } from "@/lib/db/session";

/**
 * POST /api/pits/buy → { results: BuyOutcome[] }
 * Buys the receiver's waiting stock and gold slices now, if it's fair to (SP-3).
 * Each slice that stays waiting comes back with a one-sentence reason.
 */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile(request);
    return Response.json({ results: await buyWaiting(profile) });
  } catch (e) {
    return errorResponse(e);
  }
}
