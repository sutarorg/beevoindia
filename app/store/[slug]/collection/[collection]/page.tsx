import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductExplorer } from "@/components/store/product-explorer";
import { SHOWCASE_STORES } from "@/lib/store/showcase";
import { resolveCollection } from "@/lib/backend/store-service";
import { pageMetadata } from "@/lib/metadata";

export function generateStaticParams() {
  return SHOWCASE_STORES.flatMap((store) => store.collections.map((collection) => ({ slug: store.slug, collection: collection.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; collection: string }> }): Promise<Metadata> {
  const { slug, collection: collectionSlug } = await params;
  const resolved = await resolveCollection(slug, collectionSlug);
  const store = resolved?.store;
  const collection = resolved?.collection;
  if (!store || !collection) return { title: "Collection not found", robots: { index: false, follow: false } };
  return {
    ...pageMetadata({
      title: store.serverBacked ? `${collection.name} — ${store.name}` : `${collection.name} — ${store.name} showcase`,
      description: store.serverBacked ? collection.description : `${collection.description} Illustrative showcase products only.`,
      path: `/store/${store.slug}/collection/${collection.slug}`,
    }),
    robots: store.serverBacked ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string; collection: string }> }) {
  const { slug, collection: collectionSlug } = await params;
  const resolved = await resolveCollection(slug, collectionSlug);
  const store = resolved?.store;
  const collection = resolved?.collection;
  if (!store || !collection) notFound();
  const products = store.products.filter((product) => product.collectionSlug === collection.slug);
  return (
    <div className="store-page store-collection-page">
      <div className="container store-breadcrumb"><nav aria-label="Breadcrumb"><Link href={`/store/${store.slug}`}>{store.name}</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{collection.name}</span></nav></div>
      <header className="container store-collection-header">
        <span className="store-preview-label">{store.serverBacked ? "Published collection" : "Showcase collection · sample content"}</span>
        <h1>{collection.name}</h1>
        <p>{collection.description}</p>
      </header>
      <section className="container store-section-sm" aria-label={`${collection.name} products`}>
        {products.length > 0 ? <ProductExplorer products={products} storeSlug={store.slug} serverBacked={store.serverBacked} /> : <div className="store-empty-state"><h2>No products in this collection</h2><p>Check back when the seller publishes products.</p><Link href={`/store/${store.slug}`} className="store-button store-button-primary">Browse the store</Link></div>}
      </section>
    </div>
  );
}
