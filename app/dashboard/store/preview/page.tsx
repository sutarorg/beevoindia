import type { Metadata } from "next";
import { StorePreviewWorkspace } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Store preview", "Preview the saved owner-only store.", "/dashboard/store/preview");

export default function Page() {
  return <StorePreviewWorkspace />;
}
