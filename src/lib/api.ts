import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { describeSupabaseKey } from "@/lib/db/server";

/** Turns any thrown error into a plain-English JSON response (no codes, no stack traces). */
export function errorResponse(e: unknown) {
  // Let Next.js handle its own control-flow errors (prerender bail-outs, notFound, redirects)
  unstable_rethrow(e);
  // Postgres "permission denied": almost always the anon/publishable key in SUPABASE_SERVICE_ROLE_KEY
  if ((e as { code?: string })?.code === "42501") {
    console.error(
      `Supabase refused access (${(e as Error).message}). ${describeSupabaseKey()}. ` +
        "If the key is correct, the grants at the end of the profiles migration haven't run yet.",
    );
    return Response.json({ error: "The database isn't set up on this server yet." }, { status: 503 });
  }
  // Table or column missing: a migration in supabase/migrations hasn't been run yet.
  // (42809: a missing column named like a SQL function, e.g. checkouts.mode, is read as that function)
  const code = (e as { code?: string })?.code;
  if (code === "42P01" || code === "PGRST205" || code === "42703" || code === "PGRST204" || code === "42809") {
    console.error(`Supabase table missing (${(e as Error).message}). Run the latest file in supabase/migrations.`);
    return Response.json({ error: "The database needs an update. Run the latest Supabase migration." }, { status: 503 });
  }
  if (e instanceof ZodError) {
    return Response.json({ error: e.issues[0]?.message ?? "Something in the form isn't right." }, { status: 400 });
  }
  const status = typeof (e as { status?: unknown })?.status === "number" ? (e as { status: number }).status : 500;
  const message =
    status === 500 ? "Something went wrong on our side. Please try again." : (e as Error).message;
  if (status === 500) console.error(e);
  return Response.json({ error: message }, { status });
}
