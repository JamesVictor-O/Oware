import "server-only";
import { formatPayerMoney } from "@/lib/currencies";
import { supabase, UNIQUE_VIOLATION } from "@/lib/db/server";
import { DEFAULT_SPLIT, type SplitRule } from "@/lib/split";

export type CheckoutRow = {
  id: string;
  mode: "wallet" | "direct";
  privy_user_id: string;
  invoice_id: string | null;
  receiver_wallet: string;
  payer_wallet: string | null;
  pay_symbol: string;
  usdc_units: number | string;
  amount: number | string;
  currency: string;
  payer_currency: string;
  payer_amount: number | string;
  status: "open" | "paid";
  signature: string | null;
  reference: string | null;
  expires_at: string | null;
  created_at: string;
};

export async function loadCheckout(id: string): Promise<CheckoutRow | null> {
  const { data, error } = await supabase().from("checkouts").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as CheckoutRow | null;
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/**
 * Records a verified payment exactly once: claims the checkout, adds the receiver's activity row
 * and marks the invoice paid. Returns "taken" if the transaction already paid another checkout.
 */
export async function recordPayment(
  co: CheckoutRow,
  { signature, received, from }: { signature: string; received: bigint; from: string | null },
): Promise<"recorded" | "already" | "taken"> {
  const db = supabase();
  const payer = co.payer_wallet ?? from;

  const { data: claimed, error: claimError } = await db
    .from("checkouts")
    .update({ status: "paid", signature, paid_at: new Date().toISOString(), payer_wallet: payer })
    .eq("id", co.id)
    .eq("status", "open")
    .select("id");
  if (claimError) {
    if (claimError.code === UNIQUE_VIOLATION) return "taken";
    throw claimError;
  }
  if (!claimed?.length) return "already"; // a concurrent request recorded it

  const [{ data: receiver }, invoice] = await Promise.all([
    db.from("profiles").select("split").eq("privy_user_id", co.privy_user_id).maybeSingle(),
    co.invoice_id
      ? db.from("invoices").select("note").eq("id", co.invoice_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const split = ((receiver as { split?: SplitRule } | null)?.split ?? DEFAULT_SPLIT) as SplitRule;
  const note = (invoice.data as { note?: string } | null)?.note;

  const writes = await Promise.all([
    db.from("activity").insert({
      privy_user_id: co.privy_user_id,
      kind: "in",
      amount_usdc: String(received),
      title: note ?? (payer ? `Payment from ${short(payer)}` : "Payment"),
      detail: `Paid ${formatPayerMoney(Number(co.payer_amount), co.payer_currency)} in ${co.pay_symbol}`,
      token_symbol: co.pay_symbol,
      split,
      // Stock and gold buying (SP-2, SP-3) isn't running yet: those shares wait in USDC
      stocks_waiting: split.stocks + split.gold > 0,
      signature,
    }),
    co.invoice_id
      ? db.from("invoices").update({ paid_at: new Date().toISOString() }).eq("id", co.invoice_id).is("paid_at", null)
      : Promise.resolve({ error: null }),
  ]);
  const failed = writes.find((w) => w.error && w.error.code !== UNIQUE_VIOLATION)?.error;
  if (failed) {
    // Release the claim so a retry records it (the activity row is idempotent on the signature)
    await db.from("checkouts").update({ status: "open", signature: null, paid_at: null }).eq("id", co.id);
    throw failed;
  }
  return "recorded";
}
