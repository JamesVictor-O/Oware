/**
 * Proves Oware's signer policy works before real money depends on it.
 *
 *   node scripts/test-signer.ts <privy-user-id> [--send]
 *
 * 1. Builds a tiny USDC → stock-token buy (Jupiter, mint from NEXT_PUBLIC_STOCKS_MINT,
 *    a Token-2022 token) for the test user's embedded wallet and signs it with the
 *    server signer. Expect: signed.
 * 2. Builds a plain System Program transfer and asks the signer to sign it.
 *    Expect: denied by policy.
 * With --send, step 1 is also broadcast with Privy gas sponsorship (spends 0.01 USDC).
 *
 * Needs .env.local with NEXT_PUBLIC_PRIVY_APP_ID, PRIVY_APP_SECRET,
 * PRIVY_AUTHORIZATION_PRIVATE_KEY, NEXT_PUBLIC_STOCKS_MINT and NEXT_PUBLIC_SOLANA_RPC_URL.
 * The test user must have finished onboarding with "Allow fair-price buying".
 * Standalone on purpose: app modules import "server-only", which throws outside Next.
 */
import { PrivyClient } from "@privy-io/node";
import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  fetchAddressesForLookupTables,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* fall back to the shell environment */
}

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const TEST_AMOUNT = BigInt(10_000); // 0.01 USDC in base units
const JUPITER = process.env.NEXT_PUBLIC_JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";
const TOKEN_PROGRAMS = new Set([
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
]);

function need(name: string) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing ${name} (set it in .env.local)`);
    process.exit(1);
  }
  return v;
}

const userId = process.argv[2];
const send = process.argv.includes("--send");
if (!userId || userId.startsWith("--")) {
  console.error("Usage: node scripts/test-signer.ts <privy-user-id> [--send]");
  process.exit(1);
}

const privy = new PrivyClient({ appId: need("NEXT_PUBLIC_PRIVY_APP_ID"), appSecret: need("PRIVY_APP_SECRET") });
const authorization_context = { authorization_private_keys: [need("PRIVY_AUTHORIZATION_PRIVATE_KEY")] };
const stocksMint = need("NEXT_PUBLIC_STOCKS_MINT");
const rpc = createSolanaRpc(process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com");

type JupIx = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
};

const b64 = getBase64Encoder();
function toKit(ix: JupIx): Instruction {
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
    data: new Uint8Array(b64.encode(ix.data)),
  };
}

async function compile(feePayer: Address, instructions: Instruction[], lookupTables: string[] = []) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  let message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  if (lookupTables.length) {
    const tables = await fetchAddressesForLookupTables(lookupTables.map((a) => address(a)), rpc);
    message = compressTransactionMessageUsingAddressLookupTables(message, tables);
  }
  return getBase64EncodedWireTransaction(compileTransaction(message));
}

async function main() {
  // The test user's Oware-made wallet and its Privy wallet ID
  const user = await privy.users()._get(userId);
  const wallet = user.linked_accounts.find(
    (a) => a.type === "wallet" && "chain_type" in a && a.chain_type === "solana" && "wallet_client_type" in a && a.wallet_client_type === "privy",
  ) as { id: string | null; address: string } | undefined;
  if (!wallet?.id) throw new Error("This user has no embedded Solana wallet with a server ID.");
  console.log(`Wallet ${wallet.address} (${wallet.id})`);

  const info = await privy.wallets().get(wallet.id);
  const signers = (info.additional_signers ?? []).map((s) => s.signer_id);
  console.log(`Signers on wallet: ${signers.join(", ") || "none"}`);
  if (process.env.NEXT_PUBLIC_PRIVY_SIGNER_ID && !signers.includes(process.env.NEXT_PUBLIC_PRIVY_SIGNER_ID)) {
    throw new Error("Oware's signer is not attached. Finish onboarding with 'Allow fair-price buying' first.");
  }

  // 1. Allowed: USDC → stock token through Jupiter
  const quote = await fetch(
    `${JUPITER}/quote?inputMint=${USDC_MINT}&outputMint=${stocksMint}&amount=${TEST_AMOUNT}&slippageBps=100`,
  ).then((r) => r.json());
  if (quote.error) throw new Error(`Jupiter quote: ${quote.error}`);

  const res = await fetch(`${JUPITER}/swap-instructions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quoteResponse: quote, userPublicKey: wallet.address }),
  }).then((r) => r.json());
  if (res.error) throw new Error(`Jupiter swap-instructions: ${res.error}`);

  const jupIxs: JupIx[] = [
    ...(res.computeBudgetInstructions ?? []),
    ...(res.setupInstructions ?? []),
    res.swapInstruction,
    ...(res.cleanupInstruction ? [res.cleanupInstruction] : []),
  ];
  // Same guard the app uses: never sponsor a token-account close
  const ixs = jupIxs.map(toKit).filter((ix) => !(TOKEN_PROGRAMS.has(ix.programAddress) && ix.data?.[0] === 9));
  console.log(`Programs: ${[...new Set(ixs.map((i) => i.programAddress))].join(", ")}`);

  const buyTx = await compile(address(wallet.address), ixs, res.addressLookupTableAddresses ?? []);
  const signed = await privy.wallets().solana().signTransaction(wallet.id, { transaction: buyTx, authorization_context });
  console.log(`✓ Buy signed by the Oware signer (${signed.signed_transaction.length} bytes, base64)`);

  if (send) {
    const sent = await privy.wallets().solana().signAndSendTransaction(wallet.id, {
      caip2: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
      transaction: await compile(address(wallet.address), ixs, res.addressLookupTableAddresses ?? []),
      sponsor: true,
      authorization_context,
    });
    console.log(`✓ Sent with sponsored gas: https://solscan.io/tx/${sent.hash}`);
  }

  // 2. Denied: a plain SOL transfer must be refused by the policy
  const me = createNoopSigner(address(wallet.address));
  const transferTx = await compile(address(wallet.address), [
    getTransferSolInstruction({ source: me, destination: address(wallet.address), amount: BigInt(1) }),
  ]);
  try {
    await privy.wallets().solana().signTransaction(wallet.id, { transaction: transferTx, authorization_context });
    console.error("✗ A System transfer was signed. The policy is NOT denying transfers. Fix it before going live.");
    process.exit(1);
  } catch (e) {
    console.log(`✓ System transfer refused: ${(e as Error).message}`);
  }
}

main().catch((e) => {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
});
