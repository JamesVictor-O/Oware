"use client";

import { useState } from "react";
import { useConnectWallet } from "@privy-io/react-auth";
import { useSignAndSendTransaction, useWallets } from "@privy-io/react-auth/solana";
import { getBase58Decoder } from "@solana/kit";
import type { PublicProfile } from "@/lib/profile";
import { Checkout } from "./checkout";

/**
 * Payers never sign in: they connect Phantom, Solflare or Backpack through
 * Privy's wallet connectors, and only that wallet signs the payment.
 *
 * Privy silently reconnects wallet extensions used before (and a signed-in receiver has an
 * Oware wallet too), so `useWallets` can list wallets the payer never chose on this page.
 * Only the wallet picked through our Connect button counts.
 */
export function CheckoutWithWallet({ receiver, invoiceId }: { receiver: PublicProfile; invoiceId: string | null }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const { connectWallet } = useConnectWallet({
    onSuccess: ({ wallet }) => {
      // Solana addresses are base58, never 0x
      if (!wallet.address.startsWith("0x")) setChosen(wallet.address);
    },
  });
  const { wallets } = useWallets();
  const { signAndSendTransaction } = useSignAndSendTransaction();
  const wallet = chosen ? wallets.find((w) => w.address === chosen) : undefined;

  return (
    <Checkout
      receiver={receiver}
      invoiceId={invoiceId}
      payer={{
        address: wallet?.address ?? null,
        name: wallet?.standardWallet.name ?? null,
        connect: () => connectWallet({ walletChainType: "solana-only" }),
        sign: wallet
          ? async (transaction) => {
              const bytes = Uint8Array.from(atob(transaction), (c) => c.charCodeAt(0));
              const { signature } = await signAndSendTransaction({
                transaction: bytes,
                wallet,
                chain: "solana:mainnet",
              });
              return getBase58Decoder().decode(signature);
            }
          : null,
        disconnect: wallet
          ? async () => {
              setChosen(null);
              await wallet.disconnect();
            }
          : null,
      }}
    />
  );
}
