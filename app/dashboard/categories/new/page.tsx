import type { Metadata } from "next";
import { CategoryWorkspace } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("New category", "Create a physical-product category.", "/dashboard/categories/new");

export default function Page() {
  return <CategoryWorkspace />;
}
