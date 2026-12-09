import "server-only";
import { address, createSolanaRpc } from "@solana/kit";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", // SPL Token (USDC)
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", // Token-2022 (most tokenized stocks)
] as const;

let rpc: ReturnType<typeof createSolanaRpc> | null = null;
function solana() {
  rpc ??= createSolanaRpc(process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com");
  return rpc;
}

export type TokenBalance = { mint: string; units: bigint; decimals: number };

/** Every token the wallet holds, across both token programs, as exact base units. */
export async function tokenBalances(owner: string): Promise<Map<string, TokenBalance>> {
  const results = await Promise.all(
    TOKEN_PROGRAMS.map((programId) =>
      solana()
        .getTokenAccountsByOwner(address(owner), { programId: address(programId) }, { encoding: "jsonParsed" })
        .send(),
    ),
  );

  const out = new Map<string, TokenBalance>();
  for (const { value } of results) {
    for (const { account } of value) {
      const info = account.data.parsed.info as {
        mint: string;
        tokenAmount: { amount: string; decimals: number };
      };
      const prev = out.get(info.mint);
      const units = BigInt(info.tokenAmount.amount) + (prev?.units ?? BigInt(0));
      out.set(info.mint, { mint: info.mint, units, decimals: info.tokenAmount.decimals });
    }
  }
  return out;
}

/** Base units → a display number. Display only: never use the result to move funds. */
export function toNumber(units: bigint, decimals: number) {
  const base = BigInt(10) ** BigInt(decimals);
  return Number(units / base) + Number(units % base) / Number(base);
}
