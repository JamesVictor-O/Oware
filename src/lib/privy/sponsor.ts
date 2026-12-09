import "server-only";
import type { Instruction } from "@solana/kit";
import { supabase } from "@/lib/db/server";
import { privy, signerAuthorization } from "./server";

export const SOLANA_MAINNET_CAIP2 = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
export const SPONSORED_TX_PER_DAY = 20;

const TOKEN_PROGRAMS = new Set([
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
]);
/** SPL Token / Token-2022 CloseAccount discriminator */
const CLOSE_ACCOUNT = 9;

/**
 * Privy warns that sponsored rent can be drained by opening and closing token
 * accounts. Oware never sponsors a CloseAccount: drop them before compiling.
 */
export function withoutCloseAccount<T extends Instruction>(instructions: readonly T[]): T[] {
  return instructions.filter(
    (ix) => !(TOKEN_PROGRAMS.has(ix.programAddress) && ix.data?.[0] === CLOSE_ACCOUNT),
  );
}

export class SponsorLimitError extends Error {
  status = 429;
  constructor() {
    super("You've reached today's limit for automatic buys. They'll resume tomorrow.");
  }
}

/**
 * Signs and sends a transaction the server built, with Privy paying the fees.
 * Only call this with transactions compiled on the server from `withoutCloseAccount` instructions.
 */
export async function sendSponsored({
  userId,
  walletId,
  transaction,
}: {
  userId: string;
  walletId: string;
  /** Compiled wire transaction, base64 */
  transaction: string;
}) {
  const { data: ok, error } = await supabase().rpc("claim_sponsored_tx", {
    p_user: userId,
    p_limit: SPONSORED_TX_PER_DAY,
  });
  if (error) throw error;
  if (!ok) throw new SponsorLimitError();

  return privy()
    .wallets()
    .solana()
    .signAndSendTransaction(walletId, {
      caip2: SOLANA_MAINNET_CAIP2,
      transaction,
      sponsor: true,
      authorization_context: signerAuthorization(),
    });
}
