import type { Metadata } from "next";
import { SubscriptionOverview } from "@/components/dashboard/subscription";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Subscription", "Manage BEEVO subscription access.", "/dashboard/subscription");

export default function Page() {
  return <SubscriptionOverview />;
}
