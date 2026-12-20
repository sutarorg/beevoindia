import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";

export function sellerPageMetadata(title: string, description: string, path: string): Metadata {
  return {
    ...pageMetadata({ title, description, path }),
    robots: { index: false, follow: false },
  };
}
