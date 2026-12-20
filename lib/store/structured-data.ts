import { absoluteUrl } from "@/lib/metadata";
import type { Store, StoreProduct } from "./contracts";

/**
 * Conservative merchant-listing markup. Multi-variant or unknown-availability
 * products intentionally emit nothing until the server can describe one offer.
 */
export function productJsonLd(store: Store, product: StoreProduct) {
  if (!store.serverBacked || !product.serverBacked || product.variants.length !== 1) return null;
  const variant = product.variants[0];
  if (variant.availability !== "available") return null;
  const path = `/store/${store.slug}/product/${product.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images.map((image) => absoluteUrl(image.src)),
    brand: { "@type": "Brand", name: store.name },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(path),
      priceCurrency: "INR",
      price: (variant.priceMinor / 100).toFixed(2),
      availability: "https://schema.org/InStock",
    },
  };
}
