import type { Metadata } from "next";
import { AnalyticsWorkspace } from "@/components/dashboard/analytics";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Product insights", "Review product-level seller metrics.", "/dashboard/analytics/products");

export default function Page() {
  return <AnalyticsWorkspace view="products" />;
}
