import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/dashboard/analytics";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Sales insights", "Review order and seller-reported payment metrics.", "/dashboard/analytics/sales");

export default function Page() {
  return <AnalyticsWorkspace view="sales" />;
}
