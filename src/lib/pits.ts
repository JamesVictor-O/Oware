import "server-only";
import { supabase } from "@/lib/db/server";
import { PITS, splitAmount, type PitId, type SplitRule } from "@/lib/split";

export type PitUnits = Record<PitId, bigint>;

const zero = (): PitUnits => ({ spend: BigInt(0), dollars: BigInt(0), stocks: BigInt(0), gold: BigInt(0) });

/**
 * SP-2: sows one payment into the receiver's pits by the split that applied when it landed.
 * Idempotent on the transaction signature, so a retried confirm never sows twice.
 */
export async function sowPayment({
  privyUserId,
  signature,
  received,
  split,
}: {
  privyUserId: string;
  signature: string;
  received: bigint;
  split: SplitRule;
}): Promise<PitUnits> {
  const parts = splitAmount(received, split);
  const { error } = await supabase()
    .from("pit_ledger")
    .upsert(
      PITS.map((p) => ({
        privy_user_id: privyUserId,
        pit: p.id,
        kind: "sow",
        usdc_units: parts[p.id].toString(),
        ref: signature,
      })),
      { onConflict: "ref,pit,kind", ignoreDuplicates: true },
    );
  if (error) throw error;
  return parts;
}

/** What the ledger says each pit holds in USDC (stocks and gold: USDC still waiting to be bought). */
export async function pitLedger(privyUserId: string): Promise<PitUnits> {
  const { data, error } = await supabase()
    .from("pit_balances")
    .select("pit, usdc_units")
    .eq("privy_user_id", privyUserId);
  if (error) throw error;
  const out = zero();
  for (const row of (data ?? []) as { pit: PitId; usdc_units: number | string }[]) {
    out[row.pit] = BigInt(row.usdc_units);
  }
  return out;
}

/** Order money leaves the pits when the wallet holds less USDC than the ledger (same as cash-out, CA-2). */
const DRAW_ORDER: PitId[] = ["spend", "dollars", "gold", "stocks"];

/**
 * Lines the ledger up with the USDC actually in the wallet.
 * - USDC that didn't come through an Oware payment (sent in directly) goes to Spend: it was never sown.
 * - If USDC left the wallet outside Oware, it comes out of Spend first, then Dollars, then the waiting slices.
 */
export function reconcile(ledger: PitUnits, walletUsdc: bigint): PitUnits {
  const out = { ...ledger };
  for (const id of PITS.map((p) => p.id)) if (out[id] < BigInt(0)) out[id] = BigInt(0);
  const total = PITS.reduce((s, p) => s + out[p.id], BigInt(0));

  if (walletUsdc >= total) {
    out.spend += walletUsdc - total;
    return out;
  }
  let short = total - walletUsdc;
  for (const id of DRAW_ORDER) {
    const take = out[id] < short ? out[id] : short;
    out[id] -= take;
    short -= take;
  }
  return out;
}
