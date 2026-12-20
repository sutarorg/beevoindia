import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { StoreProduct } from "@/lib/store/contracts";
import { formatInr } from "@/lib/store/format";

export function ProductCard({ product, storeSlug, serverBacked }: { product: StoreProduct; storeSlug: string; serverBacked: boolean }) {
  const href = `/store/${storeSlug}/product/${product.slug}`;
  const primaryImage = product.images[0];
  return (
    <article className="store-product-card">
      <Link href={href} className="store-product-image" tabIndex={-1} aria-hidden="true">
        {primaryImage ? <Image src={primaryImage.src} alt="" width={primaryImage.width} height={primaryImage.height} sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 22vw" /> : null}
        {!serverBacked ? <span className="store-sample-badge">Sample</span> : null}
      </Link>
      <div className="store-product-card-body">
        <p className="store-product-kicker">{serverBacked ? "Listed product" : "Showcase item"}</p>
        <h3><Link href={href}>{product.name}</Link></h3>
        <p className="store-product-price">{formatInr(product.priceMinor)} <span>{serverBacked ? "listed price" : "sample price"}</span></p>
        <Link href={href} className="store-text-link">View product <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </article>
  );
}
