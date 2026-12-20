import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/dashboard/analytics";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Traffic insights", "Review server-supplied traffic metrics.", "/dashboard/analytics/traffic");

export default function Page() {
  return <AnalyticsWorkspace view="traffic" />;
}
