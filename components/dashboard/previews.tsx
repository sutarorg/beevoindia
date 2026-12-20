/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import type { SellerProduct, SellerStore } from "@/lib/seller/contracts";
import { isSavedMediaUrl } from "@/lib/seller/media";
import { SellerStatus, formatINR } from "./primitives";

export function ProductPreviewRenderer({ product, ownerDraft = false }: { product: SellerProduct; ownerDraft?: boolean }) {
  const images = product.images.filter((image) => image.url && (ownerDraft || isSavedMediaUrl(image.url)));
  return (
    <article className="seller-storefront-product" aria-label={`${product.name || "Untitled product"} preview`}>
      <div className="seller-storefront-product-media">
        {images.length ? images.map((image) => <img key={image.id} src={image.url} alt={image.alt || product.name || "Product media"} />) : <div className="seller-preview-no-media">No media has been uploaded.</div>}
      </div>
      <div className="seller-storefront-product-copy">
        <div className="seller-preview-badges"><SellerStatus tone={product.publicationStatus === "published" ? "success" : "neutral"}>{product.publicationStatus}</SellerStatus>{ownerDraft ? <SellerStatus tone="warning">Owner-only draft</SellerStatus> : null}</div>
        <p className="seller-preview-kicker">{product.categoryName || "Category not set"}</p>
        <h2>{product.name || "Product name not set"}</h2>
        <p className="seller-preview-price">{formatINR(product.price)}</p>
        <p>{product.description || "No description has been saved."}</p>
        {product.attributes ? <div><h3>Product details</h3><p>{product.attributes}</p></div> : null}
        {product.variants.length ? <div><h3>Available variants</h3><ul className="seller-preview-variants">{product.variants.filter((variant) => !variant.archived).map((variant) => <li key={variant.id}><span>{variant.label || variant.sku}</span><span>{formatINR(variant.price)}</span><small>{variant.stock} in stock · {variant.sku}</small></li>)}</ul></div> : <p>No variants have been saved.</p>}
        {product.sizeChart ? <div><h3>Size chart</h3><p>{product.sizeChart}</p></div> : null}
      </div>
      <p className="seller-preview-disclaimer">{ownerDraft ? "This is the current owner draft, including unsaved local entries. It is not a public unpublished route." : "Preview uses the owner-only product record. Publication status is shown honestly."}</p>
    </article>
  );
}

export function StorePreviewRenderer({ store }: { store: SellerStore }) {
  return (
    <article className="seller-storefront" style={{ "--seller-store-primary": store.brand.primaryColor, "--seller-store-accent": store.brand.accentColor } as CSSProperties}>
      <header className="seller-storefront-header"><div className="seller-storefront-brand">{isSavedMediaUrl(store.logoUrl) ? <img src={store.logoUrl} alt={`${store.displayName} logo`} /> : <span>{store.displayName.slice(0, 1) || "B"}</span>}<strong>{store.displayName || "Store name not set"}</strong></div><span>Physical products</span></header>
      <section className="seller-storefront-hero"><p>Independent store</p><h2>{store.displayName || "Store name not set"}</h2><p>{store.description || "No store description has been saved."}</p>{store.announcement ? <div className="seller-storefront-announcement">{store.announcement}</div> : null}</section>
      <section className="seller-storefront-info"><div><h3>Order requests</h3><p>Customer order requests are recorded in BEEVO and continued on WhatsApp. BEEVO does not collect seller-customer order payments.</p></div><div><h3>Shipping information</h3><p>{store.shippingPolicy || store.dispatchInfo || "Shipping details have not been saved."}</p></div></section>
      <footer className="seller-storefront-footer"><span>{store.businessEmail || "Business email not set"}</span><span>{store.whatsappNumber ? `WhatsApp ${store.whatsappCountryCode} ${store.whatsappNumber}` : "WhatsApp number not set"}</span></footer>
      <p className="seller-preview-disclaimer">Shared store renderer · one live BEEVO theme · owner-only preview</p>
    </article>
  );
}
