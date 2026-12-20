import type { Metadata } from "next";
import { DiscountBrowser } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Discounts", "Manage bounded discount rules.", "/dashboard/discounts");

export default function Page() {
  return <DiscountBrowser />;
}
