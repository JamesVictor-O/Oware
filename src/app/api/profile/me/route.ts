import { errorResponse } from "@/lib/api";
import { profileByUser } from "@/lib/db/profiles";
import { verifyRequest } from "@/lib/privy/server";

/** GET /api/profile/me → { profile: Profile | null } */
export async function GET(request: Request) {
  try {
    const { userId } = await verifyRequest(request);
    return Response.json({ profile: await profileByUser(userId) });
  } catch (e) {
    return errorResponse(e);
  }
}
