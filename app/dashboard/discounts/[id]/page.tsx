import type { Metadata } from "next";
import { DiscountWorkspace } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Edit discount", "Edit a bounded discount rule.", "/dashboard/discounts");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DiscountWorkspace id={id} />;
}
