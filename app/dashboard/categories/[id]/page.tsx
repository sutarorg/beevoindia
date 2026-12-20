import type { Metadata } from "next";
import { CategoryWorkspace } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Edit category", "Edit a physical-product category.", "/dashboard/categories");

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CategoryWorkspace id={id} />;
}
