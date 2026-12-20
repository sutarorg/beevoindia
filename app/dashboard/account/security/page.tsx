import type { Metadata } from "next";
import { SecurityWorkspace } from "@/components/dashboard/account";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Account security", "Review seller account security.", "/dashboard/account/security");

export default function Page() {
  return <SecurityWorkspace />;
}
