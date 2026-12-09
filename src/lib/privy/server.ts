import "server-only";
import { PrivyClient, type User } from "@privy-io/node";
import { PRIVY_APP_ID, PRIVY_SIGNER_ID } from "./config";

let client: PrivyClient | null = null;

/** Lazily created so a build without env vars still succeeds. */
export function privy(): PrivyClient {
  if (client) return client;
  const appSecret = process.env.PRIVY_APP_SECRET;
  if (!PRIVY_APP_ID || !appSecret) throw new AuthError("Sign-in isn't set up on this server yet.", 503);
  client = new PrivyClient({ appId: PRIVY_APP_ID, appSecret });
  return client;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public status = 401,
  ) {
    super(message);
  }
}

/**
 * Verifies the Privy access token on a request (Authorization: Bearer, or the
 * `privy-token` cookie) and returns the user ID. Throws AuthError otherwise.
 * Every route that writes data calls this first.
 */
export async function verifyRequest(req: Request): Promise<{ userId: string }> {
  const header = req.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const cookie = req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith("privy-token="))
    ?.slice("privy-token=".length);
  const token = bearer || cookie;
  if (!token) throw new AuthError("Please sign in again.");
  try {
    const claims = await privy().utils().auth().verifyAccessToken(token);
    return { userId: claims.user_id };
  } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new AuthError("Your session has expired. Please sign in again.");
  }
}

export type SolanaWallet = {
  address: string;
  /** Privy wallet ID; only embedded wallets have one (needed to sign on the server). */
  id: string | null;
  embedded: boolean;
};

type AnyAccount = Record<string, unknown> & { type: string };

/** The wallet payments land in: the embedded Solana wallet, else the first linked Solana wallet. */
export function solanaWalletOf(user: User): SolanaWallet | null {
  const accounts = user.linked_accounts as unknown as AnyAccount[];
  const wallets = accounts.filter(
    (a) => a.type === "wallet" && a.chain_type === "solana" && typeof a.address === "string",
  );
  // Embedded wallets report "privy" (or "privy-v2" for newer TEE wallets)
  const embedded = wallets.find((w) => String(w.wallet_client_type ?? "").startsWith("privy"));
  const pick = embedded ?? wallets[0];
  if (!pick) return null;
  return {
    address: pick.address as string,
    id: typeof pick.id === "string" ? pick.id : null,
    embedded: !!embedded,
  };
}

/** Shape of a user's linked accounts for logs: kinds only, no addresses or emails. */
export function describeAccounts(user: User) {
  return (user.linked_accounts as unknown as AnyAccount[])
    .map((a) => [a.type, a.chain_type, a.wallet_client_type, a.connector_type].filter(Boolean).join("/"))
    .join(", ") || "none";
}

export async function getUserWallet(userId: string) {
  const user = await privy().users()._get(userId);
  const wallet = solanaWalletOf(user);
  if (!wallet) console.warn(`No Solana wallet on Privy user yet. Linked accounts: ${describeAccounts(user)}`);
  return wallet;
}

/** True when Oware's server signer is attached to this wallet. */
export async function hasOwareSigner(walletId: string) {
  if (!PRIVY_SIGNER_ID) return false;
  const wallet = await privy().wallets().get(walletId);
  return (wallet.additional_signers ?? []).some((s) => s.signer_id === PRIVY_SIGNER_ID);
}

/** Authorization context for signing with Oware's signer. Never leaves the server. */
export function signerAuthorization() {
  const key = process.env.PRIVY_AUTHORIZATION_PRIVATE_KEY;
  if (!key) throw new Error("PRIVY_AUTHORIZATION_PRIVATE_KEY is not set");
  return { authorization_private_keys: [key] };
}
