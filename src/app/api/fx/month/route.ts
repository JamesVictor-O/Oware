import type { NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { LAUNCH_CURRENCIES } from "@/lib/currencies";
import { monthFx } from "@/lib/fx";

/** GET /api/fx/month?cur=ngn → the currency against the dollar over the last 30 days (PRD DB-3) */
export async function GET(request: NextRequest) {
  const cur = (request.nextUrl.searchParams.get("cur") ?? "ngn").toLowerCase();
  if (!LAUNCH_CURRENCIES.some((c) => c.code === cur)) {
    return Response.json({ error: "Choose naira, cedi or shilling." }, { status: 400 });
  }
  try {
    return Response.json(await monthFx(cur));
  } catch (e) {
    return errorResponse(e);
  }
}
