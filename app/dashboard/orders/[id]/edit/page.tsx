import type { Metadata } from "next";
import { OrderWorkspace } from "@/components/dashboard/orders";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Edit order", "Update a valid order status or record a seller-reported payment.", "/dashboard/orders");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderWorkspace id={id} edit />;
}
