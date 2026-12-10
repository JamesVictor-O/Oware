import "server-only";
import { signature as toSignature } from "@solana/kit";
import { solanaRpc } from "@/lib/solana/rpc";
import { USDC_MINT } from "@/lib/solana/constants";

type TokenBalance = { owner?: string; mint: string; uiTokenAmount: { amount: string } };

export type ChainPayment =
  | { state: "pending" }
  | { state: "failed" }
  | {
      state: "landed";
      /** How much the receiver's USDC went up in this transaction (base units) */
      received: bigint;
      /** The fee payer: the payer's wallet, or an exchange's hot wallet */
      from: string | null;
      logs: readonly string[];
    };

function usdcOf(balances: readonly TokenBalance[] | null | undefined, owner: string) {
  return (balances ?? [])
    .filter((b) => b.mint === USDC_MINT && b.owner === owner)
    .reduce((sum, b) => sum + BigInt(b.uiTokenAmount.amount), BigInt(0));
}

/** Reads a confirmed transaction and what it did to the receiver's USDC. */
export async function readPayment(signature: string, receiver: string): Promise<ChainPayment> {
  const tx = await solanaRpc()
    .getTransaction(toSignature(signature), {
      commitment: "confirmed",
      encoding: "jsonParsed",
      maxSupportedTransactionVersion: 0,
    })
    .send();

  if (!tx?.meta) return { state: "pending" };
  if (tx.meta.err) return { state: "failed" };
  const keys = tx.transaction.message.accountKeys as readonly { pubkey: string }[];
  return {
    state: "landed",
    received:
      usdcOf(tx.meta.postTokenBalances as readonly TokenBalance[], receiver) -
      usdcOf(tx.meta.preTokenBalances as readonly TokenBalance[], receiver),
    from: keys[0]?.pubkey ?? null,
    logs: tx.meta.logMessages ?? [],
  };
}

export type Verdict =
  | { state: "paid"; received: bigint; from: string | null }
  | { state: "pending" }
  | { state: "failed"; reason: string };

/**
 * Wallet checkouts: the transaction succeeded, carries the "oware:<id>" memo, and raised the
 * receiver's USDC by at least the amount owed.
 */
export async function verifyPayment(args: {
  signature: string;
  checkoutId: string;
  receiver: string;
  usdcUnits: bigint;
}): Promise<Verdict> {
  const tx = await readPayment(args.signature, args.receiver);
  if (tx.state === "pending") return tx;
  if (tx.state === "failed")
    return { state: "failed", reason: "The payment didn't go through, so nothing was taken. Try again." };
  if (!tx.logs.some((l) => l.includes(`oware:${args.checkoutId}`)))
    return { state: "failed", reason: "That transaction isn't for this payment." };
  if (tx.received < args.usdcUnits) return { state: "failed", reason: "That transaction didn't deliver the full amount." };
  return { state: "paid", received: tx.received, from: tx.from };
}
