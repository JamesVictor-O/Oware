"use client";

import { MotionConfig } from "motion/react";
import { PrivyProvider } from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { PRIVY_APP_ID, privyConfigured } from "@/lib/privy/config";

const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const WS_URL = process.env.NEXT_PUBLIC_SOLANA_WS_URL || RPC_URL.replace(/^http/, "ws");

// Module scope: connectors and RPC clients are created once, not on every render
const solanaConnectors = toSolanaWalletConnectors();
const solanaRpcs = {
  "solana:mainnet": {
    rpc: createSolanaRpc(RPC_URL),
    rpcSubscriptions: createSolanaRpcSubscriptions(WS_URL),
    blockExplorerUrl: "https://explorer.solana.com",
  },
};

export function Providers({ children }: { children: React.ReactNode }) {
  const motion = (
    // reducedMotion="user" respects the visitor's OS setting for every Motion animation
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 260, damping: 30 }}>
      {children}
    </MotionConfig>
  );

  // Without an app ID Privy throws; sign-in screens show a setup notice instead (see RequirePrivy)
  if (!privyConfigured) return motion;

  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        // Headless: Oware draws its own sign-in screens. The Privy modal only appears
        // for connecting an existing Solana wallet and for key export.
        loginMethods: ["email", "google", "wallet"],
        appearance: {
          theme: "dark",
          accentColor: "#C8F135",
          logo: "/oware-logo/svg/oware-logo-dark.svg",
          walletChainType: "solana-only",
          walletList: ["phantom", "solflare", "backpack", "detected_solana_wallets"],
          showWalletLoginFirst: false,
        },
        embeddedWallets: {
          solana: { createOnLogin: "users-without-wallets" },
          ethereum: { createOnLogin: "off" },
          // Signing happens on the server with the Oware signer; no confirm pop-ups
          showWalletUIs: false,
        },
        externalWallets: { solana: { connectors: solanaConnectors } },
        solana: { rpcs: solanaRpcs },
      }}
    >
      {motion}
    </PrivyProvider>
  );
}
