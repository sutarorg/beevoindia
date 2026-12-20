import type { Metadata } from "next";
import { SubscriptionHistory } from "@/components/dashboard/subscription";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Subscription history", "Review BEEVO subscription receipts.", "/dashboard/subscription/history");

export default function Page() {
  return <SubscriptionHistory />;
}
