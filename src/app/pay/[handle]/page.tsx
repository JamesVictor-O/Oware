import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Checkout } from "@/components/pay/checkout";
import { CheckoutWithWallet } from "@/components/pay/payer-wallet";
import { DbConfigError } from "@/lib/db/server";
import { profileByHandle } from "@/lib/db/profiles";
import { privyConfigured } from "@/lib/privy/config";
import { HANDLE_RE, type PublicProfile } from "@/lib/profile";

export const metadata: Metadata = {
  title: "Pay",
  description: "Pay in your own currency with any token you hold. Secured on Solana.",
  robots: { index: false },
};

// Next 16 Cache Components: dynamic params are read inside <Suspense> so the shell prerenders
export default function PayPage({ params }: PageProps<"/pay/[handle]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-page" />}>
      <CheckoutForHandle params={params} />
    </Suspense>
  );
}

async function CheckoutForHandle({ params }: { params: PageProps<"/pay/[handle]">["params"] }) {
  const handle = decodeURIComponent((await params).handle).toLowerCase();
  if (!HANDLE_RE.test(handle)) notFound();

  let receiver: PublicProfile | null;
  try {
    receiver = await profileByHandle(handle);
  } catch (e) {
    // Local preview without a database: show the sample checkout instead of failing
    if (!(e instanceof DbConfigError)) throw e;
    receiver = { handle, home_currency: "ngn", wallet_address: "" };
  }
  if (!receiver) notFound();

  return privyConfigured ? (
    <CheckoutWithWallet receiver={receiver} />
  ) : (
    <Checkout receiver={receiver} payer={{ address: null, connect: null }} />
  );
}
