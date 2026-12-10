import "server-only";
import { createSolanaRpc } from "@solana/kit";

let rpc: ReturnType<typeof createSolanaRpc> | null = null;

/** One mainnet RPC client for all server code. Use a dedicated RPC in production. */
export function solanaRpc() {
  rpc ??= createSolanaRpc(process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com");
  return rpc;
}
