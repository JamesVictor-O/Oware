import { z } from "zod";
import { checkoutError } from "@/lib/checkout/respond";
import { requireProfile } from "@/lib/db/session";
import { simulateBankCashOut } from "@/lib/withdraw";

const Body = z.object({
  amount: z.number().positive("Enter how much you want to cash out.").max(1_000_000_000),
  bankId: z.string().min(1).max(20),
});

/** POST /api/cashout/bank { amount, bankId } → the recorded (simulated) cash-out. No money moves (CA-3 sandbox). */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile(request);
    return Response.json(await simulateBankCashOut(profile, Body.parse(await request.json().catch(() => ({})))));
  } catch (e) {
    return checkoutError(e);
  }
}
