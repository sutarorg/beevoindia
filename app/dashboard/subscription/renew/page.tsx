import type { Metadata } from "next";
import { SubscriptionRenewWorkspace } from "@/components/dashboard/subscription";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Manual renewal", "Manually renew a fixed BEEVO subscription term.", "/dashboard/subscription/renew");

export default function Page() {
  return <SubscriptionRenewWorkspace />;
}
