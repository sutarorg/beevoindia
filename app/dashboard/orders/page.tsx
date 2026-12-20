import type { Metadata } from "next";
import { OrderBrowser } from "@/components/dashboard/orders";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Order requests", "Review and manage customer order requests.", "/dashboard/orders");

export default function Page() {
  return <OrderBrowser />;
}
