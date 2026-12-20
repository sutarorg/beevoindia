import type { Metadata } from "next";
import { CategoryBrowser } from "@/components/dashboard/catalogue";
import { sellerPageMetadata } from "@/lib/seller/metadata";

export const metadata: Metadata = sellerPageMetadata("Categories", "Manage physical-product categories.", "/dashboard/categories");

export default function Page() {
  return <CategoryBrowser />;
}
