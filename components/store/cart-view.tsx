"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import type { CartItem } from "@/lib/store/contracts";
import { formatInr } from "@/lib/store/format";
import { useStoreCart } from "./cart-provider";

export function CartView({ storeSlug, serverBacked }: { storeSlug: string; serverBacked: boolean }) {
  const { items, subtotalMinor, restored, storageError, updateQuantity, removeItem, restoreItem } = useStoreCart();
  const [lastRemoved, setLastRemoved] = useState<CartItem | null>(null);
  const [notice, setNotice] = useState("");
  const base = `/store/${storeSlug}`;

  function remove(item: CartItem) {
    removeItem(item.productId, item.variantId);
    setLastRemoved(item);
    setNotice(`${item.productName} was removed. You can undo this change.`);
  }

  if (!restored) {
    return <div className="store-cart-loading" aria-busy="true" aria-label="Loading your cart"><span /><span /><span /></div>;
  }

  return (
    <div className="store-cart-layout">
      <section className="store-cart-lines" aria-label="Cart items">
        {storageError ? <div className="store-alert store-alert-error" role="alert">{storageError}</div> : null}
        {notice ? <div className="store-alert store-alert-success" role="status">{notice}{lastRemoved ? <button type="button" className="store-text-button" onClick={() => { restoreItem(lastRemoved); setLastRemoved(null); setNotice("Item restored."); }}>Undo</button> : null}</div> : null}
        {items.length === 0 ? (
          <div className="store-empty-state store-cart-empty">
            <ShoppingBag size={32} aria-hidden="true" />
            <h2>Your cart is empty</h2>
            <p>Explore the collection and add a product to start a preview cart.</p>
            <Link href={base} className="store-button store-button-primary">Browse products</Link>
          </div>
        ) : items.map((item) => (
          <article className="store-cart-line" key={`${item.productId}:${item.variantId}`}>
            <div className="store-cart-line-image">
              {item.image ? <Image src={item.image.src} alt={item.image.alt} width={item.image.width} height={item.image.height} sizes="112px" /> : <ShoppingBag size={28} aria-hidden="true" />}
            </div>
            <div className="store-cart-line-content">
              <p className="store-product-kicker">{serverBacked ? "Listed item" : "Showcase item"}</p>
              <h2>{item.productName}</h2>
              <p>{item.variantLabel}</p>
              <p className="store-cart-line-price">{formatInr(item.priceMinor)} <span>{serverBacked ? "listed snapshot" : "sample price"}</span></p>
              <div className="store-cart-line-actions">
                <label className="store-quantity-field">
                  <span>Quantity</span>
                  <span className="store-quantity-control">
                    <button type="button" onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)} disabled={item.quantity <= 1} aria-label={`Decrease ${item.productName} quantity`}><Minus size={16} aria-hidden="true" /></button>
                    <input type="number" min="1" max="99" value={item.quantity} onChange={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) updateQuantity(item.productId, item.variantId, Math.max(1, Math.min(99, Math.floor(next))));
                    }} aria-label={`Quantity for ${item.productName}`} />
                    <button type="button" onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)} disabled={item.quantity >= 99} aria-label={`Increase ${item.productName} quantity`}><Plus size={16} aria-hidden="true" /></button>
                  </span>
                </label>
                <button type="button" className="store-text-button store-remove-button" onClick={() => remove(item)}><Trash2 size={16} aria-hidden="true" />Remove</button>
              </div>
            </div>
          </article>
        ))}
      </section>

      <aside className="store-cart-summary" aria-label="Cart summary">
        <p className="store-product-kicker">{serverBacked ? "Browser snapshot" : "Preview summary"}</p>
        <h2>{items.length === 0 ? "Nothing to review yet" : "Review your items"}</h2>
        <dl>
          <div><dt>{serverBacked ? "Listed subtotal" : "Preview subtotal"}</dt><dd>{formatInr(subtotalMinor)}</dd></div>
          <div><dt>Shipping</dt><dd>Seller will confirm</dd></div>
        </dl>
        <p className="store-form-note">{serverBacked ? "This is not an authoritative order total. The seller must re-check product, variant, stock, price, discount, and shipping." : "Sample prices are for interface demonstration only. No stock, order, payment, or shipping is confirmed."}</p>
        {items.length > 0 ? <Link href={`${base}/checkout`} className="store-button store-button-primary store-full-width">Continue to guest checkout</Link> : null}
        <Link href={base} className="store-text-link">Continue browsing</Link>
      </aside>
    </div>
  );
}
