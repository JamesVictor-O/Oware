import "server-only";
import { errorResponse } from "@/lib/api";
import { asRefusal, Refusal } from "./server";

/** Checkout errors: refusals become { error } with their status; the rest go through errorResponse. */
export function checkoutError(e: unknown) {
  const err = asRefusal(e);
  if (err instanceof Refusal) return Response.json({ error: err.message }, { status: err.status });
  return errorResponse(err);
}
