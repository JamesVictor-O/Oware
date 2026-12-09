/**
 * Public Privy settings, safe on client and server.
 * Privy's provider throws on a malformed app ID, so screens that need sign-in
 * check `privyConfigured` and show a setup notice instead of crashing.
 */
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";

/** Privy app IDs are 25 characters (the provider validates this). */
export const privyConfigured = PRIVY_APP_ID.length === 25;

/** Key quorum ID of Oware's server signer (Dashboard → Authorization keys). */
export const PRIVY_SIGNER_ID = process.env.NEXT_PUBLIC_PRIVY_SIGNER_ID ?? "";

/** Override policy attached to the signer: allow-listed programs only. */
export const PRIVY_POLICY_ID = process.env.NEXT_PUBLIC_PRIVY_POLICY_ID ?? "";
