import type { Metadata } from "next";
import { SubscriptionPlans } from "@/components/dashboard/subscription";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Subscription plans", "View fixed BEEVO subscription plans.", "/dashboard/subscription/plans");

export default function Page() {
  return <SubscriptionPlans />;
}
