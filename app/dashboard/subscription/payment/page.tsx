import type { Metadata } from "next";
import { SubscriptionPaymentWorkspace } from "@/components/dashboard/subscription";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Subscription payment", "Pay for a fixed BEEVO subscription term.", "/dashboard/subscription/payment");

export default async function Page({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan } = await searchParams;
  return <SubscriptionPaymentWorkspace planId={plan} />;
}
