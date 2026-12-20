import type { Metadata } from "next";
import { ProductPreviewWorkspace } from "@/components/dashboard/products";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Product preview", "Preview an owner-only product record.", "/dashboard/products");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductPreviewWorkspace id={id} />;
}
