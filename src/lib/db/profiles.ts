import "server-only";
import type { Profile, PublicProfile } from "@/lib/profile";
import { supabase } from "./server";

export async function profileByUser(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase()
    .from("profiles")
    .select("*")
    .eq("privy_user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function profileByHandle(handle: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase()
    .from("profiles")
    .select("handle, home_currency, wallet_address")
    .eq("handle", handle.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data as PublicProfile | null;
}

/** Of the given handles, the ones already taken. */
export async function takenHandles(handles: string[]): Promise<Set<string>> {
  const { data, error } = await supabase().from("profiles").select("handle").in("handle", handles);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.handle as string));
}

/** Full receiver profile by handle. Server only: includes the split and the Privy user id. */
export async function receiverByHandle(handle: string): Promise<Profile | null> {
  const { data, error } = await supabase()
    .from("profiles")
    .select("*")
    .eq("handle", handle.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}
