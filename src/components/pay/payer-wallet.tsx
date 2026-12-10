"use client";

import { useConnectWallet } from "@privy-io/react-auth";
import { useSignAndSendTransaction, useWallets } from "@privy-io/react-auth/solana";
import { getBase58Decoder } from "@solana/kit";
import type { PublicProfile } from "@/lib/profile";
import { Checkout } from "./checkout";

/**
 * Payers never sign in: they connect Phantom, Solflare or Backpack through
 * Privy's wallet connectors, and only that wallet signs the payment.
 */
export function CheckoutWithWallet({ receiver, invoiceId }: { receiver: PublicProfile; invoiceId: string | null }) {
  const { connectWallet } = useConnectWallet();
  const { wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  // A signed-in receiver testing their own link also has an Oware-made wallet; payers use their own
  const external = wallets.find((w) => w.standardWallet.name !== "Privy");

  return (
    <Checkout
      receiver={receiver}
      invoiceId={invoiceId}
      payer={{
        address: external?.address ?? null,
        connect: () => connectWallet({ walletChainType: "solana-only" }),
        sign: external
          ? async (transaction) => {
              const bytes = Uint8Array.from(atob(transaction), (c) => c.charCodeAt(0));
              const { signature } = await signAndSendTransaction({
                transaction: bytes,
                wallet: external,
                chain: "solana:mainnet",
              });
              return getBase58Decoder().decode(signature);
            }
          : null,
      }}
    />
  );
}
