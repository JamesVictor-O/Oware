import { z } from "zod";
import { checkoutError } from "@/lib/checkout/respond";
import { requireProfile } from "@/lib/db/session";
import { confirmWalletWithdrawal } from "@/lib/withdraw";

const Body = z.object({
  id: z.string().regex(/^wd_[0-9a-f]{12}$/, "That cash-out isn't valid."),
  signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,90}$/, "That transaction isn't valid."),
});

/** POST /api/cashout/wallet/confirm { id, signature } → { status: "pending" } (202) or { status: "sent", signature } */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile(request);
    const { id, signature } = Body.parse(await request.json().catch(() => ({})));
    const result = await confirmWalletWithdrawal(profile, id, signature);
    return Response.json(result, { status: result.status === "pending" ? 202 : 200 });
  } catch (e) {
    return checkoutError(e);
  }
}
