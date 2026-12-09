import type { ReactNode } from "react";
import { privyConfigured } from "@/lib/privy/config";
import { LogoMark } from "@/components/brand/logo";

/** Renders children only when Privy is configured; otherwise a plain setup notice. */
export function RequirePrivy({ children }: { children: ReactNode }) {
  if (privyConfigured) return children;
  return (
    <main className="grid min-h-dvh place-items-center bg-soil px-5 text-clay">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <LogoMark size={56} tone="light" />
        <p className="font-display text-2xl font-bold">Sign-in isn&apos;t switched on yet.</p>
        <p className="text-sm text-muted-light">
          Add NEXT_PUBLIC_PRIVY_APP_ID to .env.local and restart the server. See docs/privy-setup.md.
        </p>
      </div>
    </main>
  );
}
