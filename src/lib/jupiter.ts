import "server-only";
import { USDC_MINT } from "./solana/constants";

/** Jupiter Swap API V2. `/build` returns raw instructions (ExactIn only). */
const JUPITER_API = process.env.JUPITER_API_URL || "https://api.jup.ag/swap/v2";

/** Jupiter Swap API V2 instruction format (GET /build). */
export type JupInstruction = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string; // base64
};

export type JupBuild = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  /** Minimum output after slippage: what the swap is guaranteed to deliver */
  otherAmountThreshold: string;
  priceImpactPct: string;
  computeBudgetInstructions: JupInstruction[];
  setupInstructions: JupInstruction[];
  swapInstruction: JupInstruction;
  cleanupInstruction: JupInstruction | null;
  otherInstructions: JupInstruction[];
  addressesByLookupTableAddress: Record<string, string[]> | null;
};

export class JupiterError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Bytes left for Oware's own instructions (ATA create, exact transfer, memo, compute limit). */
const OWARE_BYTES = 320;

/** Swap an exact input amount of one token into another, in the taker's own accounts (ExactIn). */
export async function buildSwap({
  inputMint,
  outputMint,
  amount,
  taker,
  slippageBps = 100,
  maxBytes = 1232,
}: {
  inputMint: string;
  outputMint: string;
  amount: bigint;
  taker: string;
  slippageBps?: number;
  maxBytes?: number;
}): Promise<JupBuild> {
  const url = new URL(`${JUPITER_API}/build`);
  url.search = new URLSearchParams({
    inputMint,
    outputMint,
    amount: amount.toString(),
    taker,
    slippageBps: String(slippageBps),
    maxBytes: String(maxBytes),
  }).toString();

  const key = process.env.JUPITER_API_KEY;
  const res = await fetch(url, {
    headers: { accept: "application/json", ...(key ? { "x-api-key": key } : {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new JupiterError(res.status, `Jupiter ${res.status} on /build: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<JupBuild>;
}

/**
 * Swap an exact input amount into USDC in the taker's own USDC account.
 * /build is ExactIn only, so callers size the input with a buffer and then transfer the
 * exact USDC amount onward in the same transaction.
 */
export function buildSwapToUsdc(args: { inputMint: string; amount: bigint; taker: string; slippageBps?: number }) {
  return buildSwap({ ...args, outputMint: USDC_MINT, maxBytes: 1232 - OWARE_BYTES });
}
