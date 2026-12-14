import "server-only";
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createNoopSigner,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from "@solana/kit";
import { getAddMemoInstruction } from "@solana-program/memo";
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from "@solana-program/token";
import { buildSwapToUsdc, type JupBuild, type JupInstruction } from "@/lib/jupiter";
import { solanaRpc } from "@/lib/solana/rpc";
import { USDC_DECIMALS, USDC_MINT } from "@/lib/solana/constants";
import { Refusal } from "./server";

const COMPUTE_BUDGET = address("ComputeBudget111111111111111111111111111111");
const MAX_TX_BYTES = 1232;

function computeUnitLimit(units: number): Instruction {
  const data = new Uint8Array(5);
  data[0] = 2; // SetComputeUnitLimit
  new DataView(data.buffer).setUint32(1, units, true);
  return { programAddress: COMPUTE_BUDGET, accounts: [], data };
}

function computeUnitPrice(microLamports: bigint): Instruction {
  const data = new Uint8Array(9);
  data[0] = 3; // SetComputeUnitPrice
  new DataView(data.buffer).setBigUint64(1, microLamports, true);
  return { programAddress: COMPUTE_BUDGET, accounts: [], data };
}

function fromJupiter(ix: JupInstruction): Instruction {
  return {
    programAddress: address(ix.programId),
    accounts: ix.accounts.map((a) => ({
      address: address(a.pubkey),
      role: a.isSigner
        ? a.isWritable
          ? AccountRole.WRITABLE_SIGNER
          : AccountRole.READONLY_SIGNER
        : a.isWritable
          ? AccountRole.WRITABLE
          : AccountRole.READONLY,
    })),
    data: new Uint8Array(Buffer.from(ix.data, "base64")),
  };
}

/**
 * Sizes the swap input so it delivers at least `usdcUnits` after slippage.
 * Jupiter's /build is ExactIn only: start from the CoinGecko estimate, and if the guaranteed
 * output falls short, scale the input up once using Jupiter's own rate.
 */
async function sizedSwap(args: {
  mint: string;
  estimate: bigint;
  max: bigint;
  usdcUnits: bigint;
  wallet: string;
  symbol: string;
}): Promise<JupBuild> {
  const tooMuch = () => new Refusal(`You don't have enough ${args.symbol} for this payment.`);
  if (args.estimate > args.max) throw tooMuch();

  let build = await buildSwapToUsdc({ inputMint: args.mint, amount: args.estimate, taker: args.wallet });
  const floor = BigInt(build.otherAmountThreshold);
  if (floor >= args.usdcUnits) return build;

  // Scale by the shortfall plus 0.5%, rounding up
  const scaled = (BigInt(build.inAmount) * args.usdcUnits * BigInt(1005)) / (floor * BigInt(1000)) + BigInt(1);
  if (scaled > args.max) throw tooMuch();
  build = await buildSwapToUsdc({ inputMint: args.mint, amount: scaled, taker: args.wallet });
  if (BigInt(build.otherAmountThreshold) < args.usdcUnits)
    throw new Refusal("The price moved too quickly. Try again.", 409);
  return build;
}

/** Solana Pay: extra read-only account on the transfer. The Token program ignores it; it makes the tx findable. */
function withReference(ix: Instruction, reference?: string): Instruction {
  if (!reference) return ix;
  return { ...ix, accounts: [...(ix.accounts ?? []), { address: address(reference), role: AccountRole.READONLY }] };
}

export type BuiltPayment = { transaction: string; payUnits: bigint };

/**
 * CO-4: one transaction the payer signs.
 * 1. (Any token but USDC) swap into the payer's own USDC account with Jupiter.
 * 2. Create the receiver's USDC account if it doesn't exist (the payer funds the rent).
 * 3. Transfer exactly `usdcUnits` to the receiver. If the swap came up short, this fails
 *    and the whole transaction reverts: the receiver can never be underpaid.
 * 4. Memo "oware:<checkout id>" so the server can match the payment.
 * Leftover USDC from the swap buffer stays in the payer's wallet.
 */
export async function buildPayment(args: {
  checkoutId: string;
  wallet: string;
  receiver: string;
  usdcUnits: bigint;
  mint: string;
  symbol: string;
  /** Estimated input for swaps (CoinGecko price plus buffer); ignored for USDC */
  estimate: bigint;
  /** The most of the token the payer holds and may spend */
  max: bigint;
  /** Solana Pay reference key, added read-only to the transfer so the payment can be found by it */
  reference?: string;
}): Promise<BuiltPayment> {
  const payer = createNoopSigner(address(args.wallet));
  const usdc = address(USDC_MINT);
  const owner = address(args.receiver);
  const [[payerAta], [receiverAta]] = await Promise.all([
    findAssociatedTokenPda({ owner: payer.address, mint: usdc, tokenProgram: TOKEN_PROGRAM_ADDRESS }),
    findAssociatedTokenPda({ owner, mint: usdc, tokenProgram: TOKEN_PROGRAM_ADDRESS }),
  ]);

  const deliver: Instruction[] = [
    getCreateAssociatedTokenIdempotentInstruction({ payer, ata: receiverAta, owner, mint: usdc }),
    withReference(
      getTransferCheckedInstruction({
        source: payerAta,
        mint: usdc,
        destination: receiverAta,
        authority: payer,
        amount: args.usdcUnits,
        decimals: USDC_DECIMALS,
      }),
      args.reference,
    ),
    getAddMemoInstruction({ memo: `oware:${args.checkoutId}` }),
  ];

  let instructions: Instruction[];
  let lookupTables: Record<Address, Address[]> = {};
  let payUnits = args.usdcUnits;

  if (args.mint === USDC_MINT) {
    if (args.usdcUnits > args.max) throw new Refusal("You don't have enough USDC for this payment.");
    instructions = [computeUnitLimit(80_000), computeUnitPrice(BigInt(100_000)), ...deliver];
  } else {
    const swap = await sizedSwap({ ...args, mint: args.mint });
    payUnits = BigInt(swap.inAmount);
    instructions = [
      computeUnitLimit(600_000),
      ...swap.computeBudgetInstructions.map(fromJupiter),
      ...swap.otherInstructions.map(fromJupiter),
      ...swap.setupInstructions.map(fromJupiter),
      fromJupiter(swap.swapInstruction),
      ...(swap.cleanupInstruction ? [fromJupiter(swap.cleanupInstruction)] : []),
      ...deliver,
    ];
    lookupTables = Object.fromEntries(
      Object.entries(swap.addressesByLookupTableAddress ?? {}).map(([table, addrs]) => [address(table), addrs.map(address)]),
    );
  }

  const { value: blockhash } = await solanaRpc().getLatestBlockhash({ commitment: "confirmed" }).send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
    (m) => compressTransactionMessageUsingAddressLookupTables(m, lookupTables),
  );
  const tx = compileTransaction(message);
  if (getTransactionEncoder().encode(tx).length > MAX_TX_BYTES)
    throw new Refusal("That token's route is too complex for one payment. Try another token.", 422);

  return { transaction: getBase64EncodedWireTransaction(tx), payUnits };
}
