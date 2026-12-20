import type { Metadata } from "next";
import { ProfilePhotoWorkspace } from "@/components/dashboard/account";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Profile photo", "Manage the seller profile photo.", "/dashboard/account/profile-photo");

export default function Page() {
  return <ProfilePhotoWorkspace />;
}
