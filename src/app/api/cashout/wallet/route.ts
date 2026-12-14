import { z } from "zod";
import { checkoutError } from "@/lib/checkout/respond";
import { requireProfile } from "@/lib/db/session";
import { buildWalletWithdrawal } from "@/lib/withdraw";

const Body = z.object({
  amount: z.number().positive("Enter how much you want to send.").max(1_000_000_000),
  to: z.string().min(32, "Enter a Solana wallet address.").max(50, "That address is too long."),
});

/**
 * POST /api/cashout/wallet { amount, to } → { id, transaction, sponsor, usdc }
 * `amount` is in the receiver's currency. The transaction is for their Oware wallet to sign.
 */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile(request);
    const input = Body.parse(await request.json().catch(() => ({})));
    return Response.json(await buildWalletWithdrawal(profile, input));
  } catch (e) {
    return checkoutError(e);
  }
}
