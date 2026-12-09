import type { Metadata } from "next";
import { Onboarding } from "@/components/onboarding/onboarding";
import { RequirePrivy } from "@/components/onboarding/require-privy";

export const metadata: Metadata = {
  title: "Start getting paid",
  description: "Create your Oware payment link in a minute.",
  robots: { index: false },
};

export default function StartPage() {
  return (
    <RequirePrivy>
      <Onboarding />
    </RequirePrivy>
  );
}
