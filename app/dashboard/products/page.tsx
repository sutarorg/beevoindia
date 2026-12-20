import type { Metadata } from "next";
import { ProductBrowser } from "@/components/dashboard/products";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Products", "Manage the physical product catalogue.", "/dashboard/products");

export default function Page() {
  return <ProductBrowser />;
}
