import type { Metadata } from "next";
import { ProductWorkspace } from "@/components/dashboard/products";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("New product", "Create a physical product draft.", "/dashboard/products/new");

export default function Page() {
  return <ProductWorkspace />;
}
