import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let db: { client: SupabaseClient; config: string } | null = null;

/**
 * Service-role Supabase client. Server only: it bypasses row-level security,
 * so every route that writes must verify the Privy user first.
 */
export function supabase(): SupabaseClient {
  // Also accept the names Supabase's own guides use (the URL is public; the key never is)
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    const missing = [!url && "SUPABASE_URL", !key && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean).join(" and ");
    // Names only, never values. Shown in the server log; the browser gets the plain message.
    console.error(`Supabase is not configured: ${missing} missing from .env.local`);
    throw new DbConfigError();
  }
  // Rebuild when the env changes (dev reloads .env.local without restarting the module)
  const config = `${url}|${key}`;
  if (db?.config !== config) {
    db = { client: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }), config };
  }
  return db.client;
}

export class DbConfigError extends Error {
  status = 503;
  constructor() {
    super("The database isn't set up on this server yet.");
  }
}

/**
 * Which kind of Supabase key the server holds, for error messages. Never returns the key itself.
 */
export function describeSupabaseKey(): string {
  const name = process.env.SUPABASE_SERVICE_ROLE_KEY ? "SUPABASE_SERVICE_ROLE_KEY" : process.env.SUPABASE_SECRET_KEY ? "SUPABASE_SECRET_KEY" : null;
  const key = (name && process.env[name]?.trim()) || "";
  if (!name) return "no key set";
  let kind = "an unrecognised key";
  if (key.startsWith("sb_secret_")) kind = "a secret key (correct)";
  else if (key.startsWith("sb_publishable_")) kind = "a publishable key (wrong: use the secret key)";
  else if (key.split(".").length === 3) {
    try {
      const role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
      kind = role === "service_role" ? "a legacy service_role key (correct)" : `a legacy "${role}" key (wrong: use service_role)`;
    } catch {
      /* not a JWT */
    }
  }
  const quoted = /^["']|["']$/.test(process.env[name] ?? "") ? ", wrapped in quotes" : "";
  return `${name} holds ${kind}${quoted}`;
}

/** Postgres unique_violation */
export const UNIQUE_VIOLATION = "23505";
