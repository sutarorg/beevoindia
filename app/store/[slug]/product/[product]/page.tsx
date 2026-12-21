import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductDetail } from "@/components/store/product-detail";
import { JsonLd } from "@/components/ui";
import { SHOWCASE_STORES } from "@/lib/store/showcase";
import { resolveStore } from "@/lib/backend/store-service";
import { pageMetadata } from "@/lib/metadata";
import { productJsonLd } from "@/lib/store/structured-data";

export function generateStaticParams() {
  return SHOWCASE_STORES.flatMap((store) => store.products.map((product) => ({ slug: store.slug, product: product.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; product: string }> }): Promise<Metadata> {
  const { slug, product: productSlug } = await params;
  const store = await resolveStore(slug);
  const product = store?.products.find((candidate) => candidate.slug === productSlug);
  if (!store || !product) return { title: "Product not found", robots: { index: false, follow: false } };
  return {
    ...pageMetadata({
      title: `${product.name} — ${store.name}`,
      description: store.serverBacked ? product.description : `${product.description} Illustrative showcase product; not live inventory.`,
      path: `/store/${store.slug}/product/${product.slug}`,
    }),
    robots: store.serverBacked ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string; product: string }> }) {
  const { slug, product: productSlug } = await params;
  const store = await resolveStore(slug);
  const product = store?.products.find((candidate) => candidate.slug === productSlug);
  if (!store || !product) notFound();
  const collection = store.collections.find((candidate) => candidate.slug === product.collectionSlug);
  const jsonLd = productJsonLd(store, product);
  return (
    <div className="store-page store-product-page">
      {jsonLd ? <JsonLd value={jsonLd} /> : null}
      <div className="container store-breadcrumb"><nav aria-label="Breadcrumb"><Link href={`/store/${store.slug}`}>{store.name}</Link><ChevronRight size={14} aria-hidden="true" />{collection ? <><Link href={`/store/${store.slug}/collection/${collection.slug}`}>{collection.name}</Link><ChevronRight size={14} aria-hidden="true" /></> : null}<span aria-current="page">{product.name}</span></nav></div>
      <section className="container store-section-sm" aria-label="Product details">
        <ProductDetail product={product} storeSlug={store.slug} serverBacked={store.serverBacked} />
      </section>
      <section className="container store-product-notes" aria-labelledby="product-notes-title">
        <div><p className="store-product-kicker">{store.serverBacked ? "Product information" : "Illustrative information"}</p><h2 id="product-notes-title">Details to review</h2></div>
        <ul>{product.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
        <p>{store.serverBacked ? "The seller will confirm product, variant, stock, price, discount, and shipping before accepting a request." : "These are sample details, not verified product specifications, reviews, stock, or shipping promises."}</p>
      </section>
    </div>
  );
}
