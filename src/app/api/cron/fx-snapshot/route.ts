import { errorResponse } from "@/lib/api";
import { snapshotRates } from "@/lib/fx";

/**
 * GET /api/cron/fx-snapshot: stores today's USD rate per currency.
 * Run daily by Vercel Cron (vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    return Response.json({ saved: await snapshotRates() });
  } catch (e) {
    return errorResponse(e);
  }
}
