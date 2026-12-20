import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/dashboard/analytics";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Conversion insights", "Review server-supplied conversion metrics.", "/dashboard/analytics/conversion");

export default function Page() {
  return <AnalyticsWorkspace view="conversion" />;
}
