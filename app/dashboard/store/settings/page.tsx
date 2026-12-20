import type { Metadata } from "next";
import { StoreEditorWorkspace } from "@/components/dashboard/store";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Store settings", "Manage store identity and contact settings.", "/dashboard/store/settings");

export default function Page() {
  return <StoreEditorWorkspace section="settings" />;
}
