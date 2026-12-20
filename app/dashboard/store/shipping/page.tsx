import type { Metadata } from "next";
import { StoreEditorWorkspace } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Shipping information", "Manage seller-authored shipping information.", "/dashboard/store/shipping");

export default function Page() {
  return <StoreEditorWorkspace section="shipping" />;
}
