import type { NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { takenHandles } from "@/lib/db/profiles";
import { handleProblem } from "@/lib/profile";

const SUFFIXES = ["designs", "studio", "works", "pay", "hq", "co"];

/**
 * GET /api/handle?name=tolu → { available: true }
 *                           | { available: false, reason, suggestion? }
 * Read-only and public: it only says whether a link is free.
 */
export async function GET(request: NextRequest) {
  const name = (request.nextUrl.searchParams.get("name") ?? "").trim().toLowerCase();
  const problem = handleProblem(name);
  if (problem && !problem.includes("reserved")) return Response.json({ available: false, reason: problem });

  try {
    const base = name.slice(0, 13).replace(/-+$/, "");
    const candidates = [
      ...SUFFIXES.map((s) => `${base}-${s}`),
      ...[1, 2, 3].map(() => `${base}${Math.floor(10 + Math.random() * 90)}`),
    ].filter((c) => !handleProblem(c));
    const taken = await takenHandles([name, ...candidates]);
    if (!problem && !taken.has(name)) return Response.json({ available: true });
    const suggestion = candidates.find((c) => !taken.has(c));
    return Response.json({ available: false, reason: problem ?? "That link is taken.", suggestion });
  } catch (e) {
    return errorResponse(e);
  }
}
