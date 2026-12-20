import type { Metadata } from "next";
import { StoreEditorWorkspace } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Store policies", "Manage seller-authored policies.", "/dashboard/store/policies");

export default function Page() {
  return <StoreEditorWorkspace section="policies" />;
}
