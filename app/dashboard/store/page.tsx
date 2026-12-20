import type { Metadata } from "next";
import { StoreControlCentre } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Store control centre", "Manage one independent seller store.", "/dashboard/store");

export default function Page() {
  return <StoreControlCentre />;
}
