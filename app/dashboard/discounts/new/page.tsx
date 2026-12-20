import type { Metadata } from "next";
import { DiscountWorkspace } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("New discount", "Create an enforceable discount rule.", "/dashboard/discounts/new");

export default function Page() {
  return <DiscountWorkspace />;
}
