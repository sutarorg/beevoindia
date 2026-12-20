import type { Metadata } from "next";
import { NotificationsWorkspace } from "@/components/dashboard/account";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Notifications", "Manage seller notification preferences.", "/dashboard/account/notifications");

export default function Page() {
  return <NotificationsWorkspace />;
}
