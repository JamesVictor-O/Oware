import type { Metadata } from "next";
import { AppGate } from "@/components/dashboard/app-gate";
import { DashboardShell } from "@/components/dashboard/shell";
import { RequirePrivy } from "@/components/onboarding/require-privy";

// The dashboard is private: keep it out of search results
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <RequirePrivy>
      <AppGate>
        <DashboardShell>{children}</DashboardShell>
      </AppGate>
    </RequirePrivy>
  );
}
