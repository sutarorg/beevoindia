import type { Metadata } from "next";
import { AccountProfileWorkspace } from "@/components/dashboard/account";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Account profile", "Manage the seller account profile.", "/dashboard/account");

export default function Page() {
  return <AccountProfileWorkspace />;
}
