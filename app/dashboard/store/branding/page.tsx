import type { Metadata } from "next";
import { StoreEditorWorkspace } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Store branding", "Manage bounded store branding.", "/dashboard/store/branding");

export default function Page() {
  return <StoreEditorWorkspace section="branding" />;
}
