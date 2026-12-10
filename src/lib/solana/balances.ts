import "server-only";
import { address } from "@solana/kit";
import { solanaRpc as solana } from "./rpc";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", // SPL Token (USDC)
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", // Token-2022 (most tokenized stocks)
] as const;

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

/** Native SOL in lamports. */
export async function solBalance(owner: string): Promise<bigint> {
  const { value } = await solana().getBalance(address(owner)).send();
  return BigInt(value);
}

/** Base units → a display number. Display only: never use the result to move funds. */
export function toNumber(units: bigint, decimals: number) {
  const base = BigInt(10) ** BigInt(decimals);
  return Number(units / base) + Number(units % base) / Number(base);
}
