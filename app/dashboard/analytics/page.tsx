import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/dashboard/analytics";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Insights overview", "Review seller insights.", "/dashboard/analytics");

export default function Page() {
  return <AnalyticsWorkspace view="overview" />;
}
