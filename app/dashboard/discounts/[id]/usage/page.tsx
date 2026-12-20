import type { Metadata } from "next";
import { DiscountUsageWorkspace } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Discount usage", "Review server-returned discount applications.", "/dashboard/discounts");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DiscountUsageWorkspace id={id} />;
}
