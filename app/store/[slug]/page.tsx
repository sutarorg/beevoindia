import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, PackageOpen, ShieldCheck } from "lucide-react";
import { ProductCard } from "@/components/store/product-card";
import { SHOWCASE_STORES } from "@/lib/store/showcase";
import { resolveStore } from "@/lib/backend/store-service";
import { pageMetadata } from "@/lib/metadata";

export function generateStaticParams() {
  return SHOWCASE_STORES.map((store) => ({ slug: store.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await resolveStore(slug);
  if (!store) return { title: "Store not found", robots: { index: false, follow: false } };
  return {
    ...pageMetadata({
      title: store.serverBacked ? `${store.name} — Independent store` : `${store.name} — Showcase preview`,
      description: store.serverBacked ? store.description : `${store.description} Illustrative products only; no live inventory or customer-order payments.`,
      path: `/store/${store.slug}`,
    }),
    robots: store.serverBacked ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await resolveStore(slug);
  if (!store) notFound();
  const firstCollection = store.collections[0];
  return (
    <div className="store-page">
      <section className="store-hero">
        <div className="container store-hero-inner">
          <div className="store-hero-copy">
            <span className="store-preview-label">{store.serverBacked ? "Independent store" : "Showcase preview · sample content"}</span>
            <h1>{store.name}</h1>
            <p className="store-hero-tagline">{store.tagline}</p>
            <p>{store.description}</p>
            <div className="store-hero-actions">
              {firstCollection ? <Link href={`/store/${store.slug}/collection/${firstCollection.slug}`} className="store-button store-button-primary">Browse collection <ArrowRight size={17} aria-hidden="true" /></Link> : null}
              <Link href={`/store/${store.slug}/track`} className="store-button store-button-secondary">Track an order</Link>
            </div>
            <ul className="store-hero-notes"><li><ShieldCheck size={16} aria-hidden="true" />Guest order requests</li><li><PackageOpen size={16} aria-hidden="true" />Physical products only</li></ul>
          </div>
          <div className="store-hero-visual">
            <Image src={store.heroImage.src} alt={store.heroImage.alt} width={store.heroImage.width} height={store.heroImage.height} sizes="(max-width: 800px) 100vw, 48vw" priority />
            <span>{store.serverBacked ? "Seller storefront" : "Illustrative preview"}</span>
          </div>
        </div>
      </section>

      <section className="store-section container" aria-labelledby="store-collections-title">
        <div className="store-section-heading"><div><p className="store-product-kicker">Explore the catalogue</p><h2 id="store-collections-title">Collections</h2></div><p>{store.serverBacked ? "Published collections from this seller." : "Sample collections for this isolated preview."}</p></div>
        <div className="store-collection-grid">
          {store.collections.map((collection) => {
            const count = store.products.filter((product) => product.collectionSlug === collection.slug).length;
            return <Link key={collection.id} href={`/store/${store.slug}/collection/${collection.slug}`} className="store-collection-card"><div><p className="store-product-kicker">{count} {count === 1 ? "product" : "products"}</p><h3>{collection.name}</h3><p>{collection.description}</p><span className="store-text-link">View collection <ArrowRight size={15} aria-hidden="true" /></span></div></Link>;
          })}
        </div>
      </section>

      <section className="store-section store-section-canvas" aria-labelledby="store-products-title">
        <div className="container"><div className="store-section-heading"><div><p className="store-product-kicker">{store.serverBacked ? "Published products" : "Sample products"}</p><h2 id="store-products-title">Featured pieces</h2></div><p>{store.serverBacked ? "Listed prices are snapshots; the seller confirms the final request." : "Demonstration products and prices only — not production inventory."}</p></div><div className="store-product-grid">{store.products.map((product) => <ProductCard key={product.id} product={product} storeSlug={store.slug} serverBacked={store.serverBacked} />)}</div></div>
      </section>
    </div>
  );
}
