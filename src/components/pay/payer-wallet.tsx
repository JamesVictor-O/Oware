"use client";

import { useConnectWallet } from "@privy-io/react-auth";
import { useWallets } from "@privy-io/react-auth/solana";
import type { PublicProfile } from "@/lib/profile";
import { Checkout } from "./checkout";

/**
 * Payers never sign in: they connect Phantom, Solflare or Backpack through
 * Privy's wallet connectors, and only that wallet signs the payment.
 */
export function CheckoutWithWallet({ receiver }: { receiver: PublicProfile }) {
  const { connectWallet } = useConnectWallet();
  const { wallets } = useWallets();
  // A signed-in receiver testing their own link also has an Oware-made wallet; payers use their own
  const external = wallets.find((w) => w.standardWallet.name !== "Privy");

  return (
    <Checkout
      receiver={receiver}
      payer={{
        address: external?.address ?? null,
        connect: () => connectWallet({ walletChainType: "solana-only" }),
      }}
    />
  );
}
