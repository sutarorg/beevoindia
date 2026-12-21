import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CartView } from "@/components/store/cart-view";
import { resolveStore } from "@/lib/backend/store-service";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review a store-scoped cart. Browser prices are not authoritative and shipping is confirmed by the seller.",
  robots: { index: false, follow: false },
};

export default async function CartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await resolveStore(slug);
  if (!store) notFound();
  return (
    <div className="container store-page store-private-page">
      <header className="store-private-header"><span className="store-preview-label">{store.serverBacked ? "Private cart" : "Preview cart · stored only in this browser"}</span><h1>Your cart</h1><p>Your cart is isolated to {store.name}. Refreshing or moving between store pages preserves it; another store has a separate cart.</p></header>
      <CartView storeSlug={store.slug} serverBacked={store.serverBacked} />
    </div>
  );
}
