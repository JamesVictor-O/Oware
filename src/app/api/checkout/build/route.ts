import { randomBytes } from "node:crypto";
import { isAddress } from "@solana/kit";
import { z } from "zod";
import { payerTokens, priceTarget, Refusal, resolveTarget, SWAP_BUFFER } from "@/lib/checkout/server";
import { checkoutError } from "@/lib/checkout/respond";
import { buildPayment } from "@/lib/checkout/transaction";
import type { BuildResponse } from "@/lib/checkout/types";
import { supabase } from "@/lib/db/server";
import { toNumber } from "@/lib/solana/balances";
import { USDC_MINT } from "@/lib/solana/constants";

/** Unpaid connected-wallet checkouts close after this, like the other payment modes. */
const WALLET_CHECKOUT_MINUTES = 10;

const Body = z.object({
  handle: z.string().min(3).max(20),
  invoice: z.string().max(40).optional(),
  amount: z.number().positive().max(1_000_000_000).optional(),
  payerCurrency: z.string().regex(/^[a-z]{3}$/i, "Pick a currency."),
  wallet: z.string().refine(isAddress, "That wallet address isn't valid."),
  mint: z.string().refine(isAddress, "Pick a token to pay with."),
});

/**
 * POST /api/checkout/build → an unsigned transaction for the payer's wallet (CO-4).
 * Public. Re-prices on the server and re-checks the token: nothing the browser sends is trusted
 * beyond who is paying, with what, and (for standing links) how much.
 */
export async function POST(request: Request) {
  try {
    const input = Body.parse(await request.json().catch(() => ({})));
    const target = await resolveTarget(input);
    const priced = await priceTarget(target, input.payerCurrency);

    const { tokens, feeProblem, held: list } = await payerTokens(input.wallet, priced, target.receiver.wallet_address);
    if (feeProblem) throw new Refusal(feeProblem);
    const token = tokens.find((t) => t.mint === input.mint);
    if (!token) throw new Refusal("That token isn't in your wallet any more. Pick another one.");
    if (!token.ok) throw new Refusal(token.reason ?? `We can't accept ${token.symbol}.`);

    const held = list.find((t) => t.mint === input.mint)!;
    // Swap input estimate in base units: the USD owed over the token's price, plus the buffer
    const estimate =
      input.mint === USDC_MINT
        ? priced.usdcUnits
        : BigInt(Math.ceil((priced.usdNeeded / token.usdPrice) * (1 + SWAP_BUFFER) * 10 ** held.decimals));

    const checkoutId = `co_${randomBytes(6).toString("hex")}`;
    const built = await buildPayment({
      checkoutId,
      wallet: input.wallet,
      receiver: target.receiver.wallet_address,
      usdcUnits: priced.usdcUnits,
      mint: input.mint,
      symbol: token.symbol,
      estimate,
      max: held.units,
    });

    const { error } = await supabase().from("checkouts").insert({
      id: checkoutId,
      privy_user_id: target.receiver.privy_user_id,
      invoice_id: target.invoice?.id ?? null,
      receiver_wallet: target.receiver.wallet_address,
      payer_wallet: input.wallet,
      pay_mint: input.mint,
      pay_symbol: token.symbol,
      pay_units: built.payUnits.toString(),
      usdc_units: priced.usdcUnits.toString(),
      amount: target.amount,
      currency: target.currency,
      payer_currency: input.payerCurrency.toLowerCase(),
      payer_amount: priced.payerAmount,
      // The signed transaction's blockhash dies in about a minute; a landed one still confirms after this
      expires_at: new Date(Date.now() + WALLET_CHECKOUT_MINUTES * 60_000).toISOString(),
    });
    if (error) throw error;

    const body: BuildResponse = {
      checkoutId,
      transaction: built.transaction,
      payer: { currency: input.payerCurrency.toLowerCase(), amount: priced.payerAmount },
      spend: { symbol: token.symbol, amount: toNumber(built.payUnits, held.decimals) },
    };
    return Response.json(body, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return checkoutError(e);
  }
}
