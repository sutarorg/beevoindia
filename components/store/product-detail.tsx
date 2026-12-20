"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Minus, Plus, ShoppingBag, X } from "lucide-react";
import type { StoreProduct } from "@/lib/store/contracts";
import { formatInr } from "@/lib/store/format";
import { useStoreCart } from "./cart-provider";

export function ProductDetail({ product, storeSlug, serverBacked }: { product: StoreProduct; storeSlug: string; serverBacked: boolean }) {
  const { addItem } = useStoreCart();
  const [activeImage, setActiveImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(product.variants[0]?.id ?? null);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const selectedVariant = product.variants.find((variant) => variant.id === selectedVariantId) ?? null;
  const selectedOptions = selectedVariant?.options ?? {};
  const currentImage = product.images[activeImage] ?? product.images[0];
  const canAdd = Boolean(selectedVariant) && (!serverBacked || selectedVariant?.availability === "available");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (lightboxOpen && !dialog.open) dialog.showModal();
    if (!lightboxOpen && dialog.open) dialog.close();
  }, [lightboxOpen]);

  function chooseOption(name: string, value: string) {
    const next = { ...selectedOptions, [name]: value };
    const match = product.variants.find((variant) =>
      product.options.every((option) => variant.options[option.name] === (next[option.name] ?? selectedOptions[option.name])),
    );
    setSelectedVariantId(match?.id ?? null);
    setNotice(match ? `${match.label} selected.` : "That combination is not available in this showcase.");
  }

  function addToCart() {
    if (!selectedVariant || !canAdd) return;
    addItem({
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      variantId: selectedVariant.id,
      variantLabel: selectedVariant.label,
      image: product.images[0] ?? null,
      quantity,
      priceMinor: selectedVariant.priceMinor,
      serverBacked,
    });
    setNotice(serverBacked
      ? "Added to your cart. The seller will confirm the final price, availability, and shipping."
      : "Added to the preview cart. This is not a live stock reservation or an order.");
  }

  return (
    <div className="store-product-detail">
      <div className="store-gallery">
        <button type="button" className="store-gallery-main" onClick={() => setLightboxOpen(true)} aria-label="View larger product image">
          {currentImage ? <Image src={currentImage.src} alt={currentImage.alt} width={currentImage.width} height={currentImage.height} sizes="(max-width: 900px) 100vw, 55vw" priority /> : null}
          <span className="store-gallery-expand"><Expand size={16} aria-hidden="true" />View larger</span>
        </button>
        <div className="store-gallery-controls">
          <button type="button" className="store-icon-button" onClick={() => setActiveImage((index) => Math.max(0, index - 1))} disabled={activeImage === 0} aria-label="Previous product image"><ChevronLeft size={20} aria-hidden="true" /></button>
          <p aria-live="polite">Image {activeImage + 1} of {product.images.length}</p>
          <button type="button" className="store-icon-button" onClick={() => setActiveImage((index) => Math.min(product.images.length - 1, index + 1))} disabled={activeImage >= product.images.length - 1} aria-label="Next product image"><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
        <div className="store-gallery-thumbnails" aria-label="Product images">
          {product.images.map((image, index) => (
            <button key={`${image.src}-${index}`} type="button" className={index === activeImage ? "is-active" : ""} onClick={() => setActiveImage(index)} aria-label={`View product image ${index + 1} of ${product.images.length}`} aria-pressed={index === activeImage}>
              <Image src={image.src} alt="" width={image.width} height={image.height} sizes="88px" />
            </button>
          ))}
        </div>
      </div>

      <div className="store-product-info">
        <p className="store-product-kicker">{serverBacked ? "Listed product" : "Showcase product · not live inventory"}</p>
        <h1>{product.name}</h1>
        <p className="store-detail-price">{formatInr(selectedVariant?.priceMinor ?? product.priceMinor)} <span>{serverBacked ? "listed price; seller confirms final amount" : "sample price"}</span></p>
        <p className="store-detail-description">{product.description}</p>

        <div className="store-variant-picker">
          {product.options.map((option) => (
            <fieldset key={option.name}>
              <legend>{option.name}</legend>
              <div className="store-option-buttons">
                {option.values.map((value) => {
                  const selected = selectedOptions[option.name] === value;
                  const matching = product.variants.filter((variant) => variant.options[option.name] === value);
                  const unavailable = serverBacked && matching.length > 0 && matching.every((variant) => variant.availability === "unavailable");
                  return (
                    <button key={value} type="button" className={selected ? "is-selected" : ""} aria-pressed={selected} disabled={unavailable} onClick={() => chooseOption(option.name, value)}>
                      {value}{unavailable ? <span className="store-option-unavailable">Unavailable</span> : null}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>

        {selectedVariant ? <p className="store-selected-variant">Selected: <strong>{selectedVariant.label}</strong></p> : <p className="store-field-error" role="alert">Choose a product variant.</p>}
        {serverBacked && selectedVariant?.availability === "unavailable" ? <p className="store-field-error" role="alert">This variant is unavailable. Choose another option.</p> : null}
        {serverBacked && selectedVariant?.availability === "unknown" ? <p className="store-form-note">Availability must be confirmed by the seller.</p> : null}

        <div className="store-purchase-row">
          <label className="store-quantity-field">
            <span>Quantity</span>
            <span className="store-quantity-control">
              <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus size={17} aria-hidden="true" /></button>
              <input type="number" min="1" max="99" value={quantity} onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next)) setQuantity(Math.max(1, Math.min(99, Math.floor(next))));
              }} aria-label="Quantity" />
              <button type="button" onClick={() => setQuantity((value) => Math.min(99, value + 1))} disabled={quantity >= 99} aria-label="Increase quantity"><Plus size={17} aria-hidden="true" /></button>
            </span>
          </label>
          <button type="button" className="store-button store-button-primary store-add-button" onClick={addToCart} disabled={!canAdd}>
            <ShoppingBag size={18} aria-hidden="true" />{serverBacked ? "Add to cart" : "Add preview item to cart"}
          </button>
        </div>
        <div className="store-detail-actions" role="status" aria-live="polite">
          {notice ? <p>{notice}</p> : null}
          <Link href={`/store/${storeSlug}/cart`} className="store-text-link">View cart <ChevronRight size={15} aria-hidden="true" /></Link>
        </div>
        <p className="store-form-note">{serverBacked ? "Cart prices are a browser snapshot. The seller confirms product, variant, stock, price, discount, and shipping before an order request is accepted." : "This is demonstration content. Adding an item does not reserve stock, create an order, or collect a payment."}</p>
      </div>

      <dialog ref={dialogRef} className="store-lightbox" aria-label="Larger product image" onClose={() => setLightboxOpen(false)}>
        <div className="store-lightbox-inner">
          <button type="button" className="store-icon-button store-lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Close larger image"><X size={22} aria-hidden="true" /></button>
          {currentImage ? <Image src={currentImage.src} alt={currentImage.alt} width={currentImage.width} height={currentImage.height} sizes="90vw" /> : null}
        </div>
      </dialog>
    </div>
  );
}
