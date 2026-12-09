/**
 * Receiver profile rules, shared by the onboarding UI and the API.
 */
import { z } from "zod";
import { LAUNCH_CURRENCIES } from "@/lib/currencies";
import { validateSplit, type SplitRule } from "@/lib/split";

export const RESERVED_HANDLES = new Set(["app", "pay", "api", "start", "admin", "oware", "help"]);

export const HANDLE_RE = /^[a-z0-9-]{3,20}$/;

/** Plain-English reason a handle can't be used, or null when the shape is fine. */
export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return "Use at least 3 characters.";
  if (handle.length > 20) return "Keep it to 20 characters or fewer.";
  if (!HANDLE_RE.test(handle)) return "Use lowercase letters, numbers and hyphens only.";
  if (handle.startsWith("-") || handle.endsWith("-")) return "It can't start or end with a hyphen.";
  if (RESERVED_HANDLES.has(handle)) return "That one is reserved. Try another.";
  return null;
}

/** Turns a name or email into a handle suggestion: "Tolu Ade" → "tolu-ade". */
export function toHandle(raw: string): string {
  return raw
    .split("@")[0]
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20)
    .replace(/-+$/, "");
}

export const CURRENCY_CODES = LAUNCH_CURRENCIES.map((c) => c.code) as [string, ...string[]];

const pct = z.number().int().min(0).max(100);

export const SplitSchema = z
  .object({ spend: pct.min(10), dollars: pct, stocks: pct, gold: pct })
  .strict()
  .superRefine((s, ctx) => {
    const err = validateSplit(s);
    if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
  });

export const ProfileInput = z.object({
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .superRefine((h, ctx) => {
      const err = handleProblem(h);
      if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
    }),
  home_currency: z.enum(CURRENCY_CODES),
  split: SplitSchema,
});

export type ProfileInput = z.infer<typeof ProfileInput>;

export type Profile = {
  privy_user_id: string;
  wallet_address: string;
  handle: string;
  home_currency: string;
  split: SplitRule;
  auto_invest: boolean;
  auto_invest_granted_at: string | null;
  created_at: string;
};

/** What anyone may see about a receiver (the public pay page). */
export type PublicProfile = Pick<Profile, "handle" | "home_currency" | "wallet_address">;
