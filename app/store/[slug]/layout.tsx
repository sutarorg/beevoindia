import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { StoreCartProvider } from "@/components/store/cart-provider";
import { StoreFooter } from "@/components/store/store-footer";
import { StoreHeader } from "@/components/store/store-header";
import { getShowcaseStore, SHOWCASE_STORES } from "@/lib/store/showcase";

export function generateStaticParams() {
  return SHOWCASE_STORES.map((store) => ({ slug: store.slug }));
}

export default async function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = getShowcaseStore(slug);
  if (!store) notFound();
  return (
    <StoreCartProvider storeSlug={store.slug}>
      <div className="storefront">
        <StoreHeader store={store} />
        <div className="store-main">{children}</div>
        <StoreFooter store={store} />
      </div>
    </StoreCartProvider>
  );
}
