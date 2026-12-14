import { randomBytes } from "node:crypto";
import { z } from "zod";
import { errorResponse } from "@/lib/api";
import { requireProfile } from "@/lib/db/session";
import { supabase } from "@/lib/db/server";
import { INVOICE_CURRENCIES } from "@/lib/currencies";
import { MIN_PAYMENT_USD } from "@/lib/checkout/minimum";

export type Invoice = {
  id: string;
  amount: number;
  currency: string;
  note: string;
  status: "waiting" | "paid" | "expired";
  createdAt: string;
  expiresAt: string | null;
};

const EXPIRY_DAYS = { never: null, "1d": 1, "7d": 7, "30d": 30 } as const;

const Create = z.object({
  amount: z.number().positive("Enter an amount above zero.").max(1_000_000_000),
  currency: z.enum(INVOICE_CURRENCIES),
  note: z.string().trim().min(1, "Add a note so your client knows what it's for.").max(120, "Keep the note under 120 characters."),
  expiry: z.enum(["never", "1d", "7d", "30d"]),
}).refine((i) => i.currency !== "usd" || i.amount >= MIN_PAYMENT_USD, {
  message: `The smallest invoice is $${MIN_PAYMENT_USD}, so the network fee doesn't eat the payment.`,
  path: ["amount"],
});

type Row = { id: string; amount: number; currency: string; note: string; created_at: string; expires_at: string | null; paid_at: string | null };

function toInvoice(r: Row): Invoice {
  const status = r.paid_at ? "paid" : r.expires_at && new Date(r.expires_at) < new Date() ? "expired" : "waiting";
  return { id: r.id, amount: Number(r.amount), currency: r.currency, note: r.note, status, createdAt: r.created_at, expiresAt: r.expires_at };
}

/** GET /api/invoices → the receiver's invoice links, newest first (PRD PL-1) */
export async function GET(request: Request) {
  try {
    const profile = await requireProfile(request);
    const { data, error } = await supabase()
      .from("invoices")
      .select("*")
      .eq("privy_user_id", profile.privy_user_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return Response.json({ invoices: (data as Row[]).map(toInvoice) });
  } catch (e) {
    return errorResponse(e);
  }
}

/** POST /api/invoices { amount, currency, note, expiry } → { invoice } */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile(request);
    const input = Create.parse(await request.json().catch(() => ({})));
    const days = EXPIRY_DAYS[input.expiry];
    const { data, error } = await supabase()
      .from("invoices")
      .insert({
        id: `inv-${randomBytes(4).toString("hex")}`,
        privy_user_id: profile.privy_user_id,
        amount: input.amount,
        currency: input.currency,
        note: input.note,
        expires_at: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return Response.json({ invoice: toInvoice(data as Row) });
  } catch (e) {
    return errorResponse(e);
  }
}
