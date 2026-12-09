import "server-only";
import { AuthError, verifyRequest } from "@/lib/privy/server";
import { profileByUser } from "./profiles";

/** Verifies the request and loads the caller's profile; 404 if they haven't onboarded. */
export async function requireProfile(req: Request) {
  const { userId } = await verifyRequest(req);
  const profile = await profileByUser(userId);
  if (!profile) throw new AuthError("Finish setting up your link first.", 404);
  return profile;
}
