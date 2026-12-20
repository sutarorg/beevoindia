"use client";

import Link from "next/link";
import { ShoppingBag, Store as StoreIcon } from "lucide-react";
import type { Store } from "@/lib/store/contracts";
import { useStoreCart } from "./cart-provider";

export function StoreHeader({ store }: { store: Store }) {
  const { count, restored } = useStoreCart();
  const base = `/store/${store.slug}`;
  return (
    <header className="store-header">
      <div className="container store-header-inner">
        <Link href={base} className="store-brand">
          <span className="store-brand-mark"><StoreIcon size={21} aria-hidden="true" /></span>
          <span>
            <strong>{store.name}</strong>
            <small>{store.serverBacked ? "Independent seller" : "Sample seller · Showcase preview"}</small>
          </span>
        </Link>
        <nav className="store-nav" aria-label="Store navigation">
          <Link href={base}>Shop</Link>
          <Link href={`${base}/track`}>Track order</Link>
          <Link href={`${base}/cart`} className="store-cart-link">
            <ShoppingBag size={19} aria-hidden="true" />
            <span>Cart</span>
            <span className="store-cart-count" aria-live="polite">{restored ? count : 0}</span>
            <span className="sr-only"> items</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
