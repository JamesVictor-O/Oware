import { Suspense } from "react";
import { Checkout } from "@/components/pay/checkout";

// Next 16 Cache Components: dynamic params are read inside <Suspense> so the shell prerenders
export default function PayPage({ params }: PageProps<"/pay/[handle]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-page" />}>
      <CheckoutForHandle params={params} />
    </Suspense>
  );
}

async function CheckoutForHandle({ params }: { params: PageProps<"/pay/[handle]">["params"] }) {
  const { handle } = await params;
  return <Checkout handle={handle} />;
}
