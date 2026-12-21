import type { CartItem, CartSnapshot, StoreImage } from "./contracts";
import { STORE_SLUG_PATTERN } from "./contracts";

export const CART_STORAGE_VERSION = 1 as const;
export const MAX_CART_QUANTITY = 99;

export function cartStorageKey(storeSlug: string) {
  return `beevo.store-cart.v1.${storeSlug}`;
}

export function isStoreImage(value: unknown): value is StoreImage {
  if (!value || typeof value !== "object") return false;
  const image = value as Record<string, unknown>;
  return (
    typeof image.src === "string" &&
    (/^\/images\/[A-Za-z0-9._/-]+$/.test(image.src) || /^\/api\/media\/[0-9a-f-]{36}$/i.test(image.src)) &&
    !image.src.startsWith("//") &&
    typeof image.alt === "string" &&
    typeof image.width === "number" &&
    Number.isInteger(image.width) &&
    image.width > 0 &&
    typeof image.height === "number" &&
    Number.isInteger(image.height) &&
    image.height > 0
  );
}

export function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" && item.productId.length > 0 && item.productId.length <= 160 &&
    typeof item.productSlug === "string" && item.productSlug.length > 0 && item.productSlug.length <= 160 &&
    typeof item.productName === "string" && item.productName.length > 0 && item.productName.length <= 160 &&
    typeof item.variantId === "string" && item.variantId.length > 0 && item.variantId.length <= 200 &&
    typeof item.variantLabel === "string" && item.variantLabel.length <= 200 &&
    (item.image === null || isStoreImage(item.image)) &&
    typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= MAX_CART_QUANTITY &&
    typeof item.priceMinor === "number" && Number.isSafeInteger(item.priceMinor) && item.priceMinor >= 0 &&
    typeof item.serverBacked === "boolean"
  );
}

/** Ignore malformed or cross-store browser data instead of trusting it. */
export function parseCartSnapshot(value: unknown, storeSlug: string): CartItem[] {
  if (!STORE_SLUG_PATTERN.test(storeSlug) || !value || typeof value !== "object") return [];
  const snapshot = value as Partial<CartSnapshot>;
  if (snapshot.version !== CART_STORAGE_VERSION || snapshot.storeSlug !== storeSlug || !Array.isArray(snapshot.items)) {
    return [];
  }
  const seen = new Set<string>();
  return snapshot.items.filter(isCartItem).filter((item) => {
    const key = `${item.productId}:${item.variantId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function addCartItem(items: CartItem[], item: CartItem): CartItem[] {
  const existing = items.find((candidate) => candidate.productId === item.productId && candidate.variantId === item.variantId);
  if (!existing) return [...items, { ...item, quantity: Math.min(MAX_CART_QUANTITY, item.quantity) }];
  return items.map((candidate) =>
    candidate.productId === item.productId && candidate.variantId === item.variantId
      ? { ...candidate, quantity: Math.min(MAX_CART_QUANTITY, candidate.quantity + item.quantity) }
      : candidate,
  );
}

export function updateCartItemQuantity(items: CartItem[], productId: string, variantId: string, quantity: number): CartItem[] {
  if (!Number.isInteger(quantity) || quantity < 1) return items;
  return items.map((item) =>
    item.productId === productId && item.variantId === variantId
      ? { ...item, quantity: Math.min(MAX_CART_QUANTITY, quantity) }
      : item,
  );
}

export function removeCartItem(items: CartItem[], productId: string, variantId: string): CartItem[] {
  return items.filter((item) => !(item.productId === productId && item.variantId === variantId));
}

export function cartCount(items: CartItem[]) {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function cartSubtotalMinor(items: CartItem[]) {
  return items.reduce((total, item) => total + item.priceMinor * item.quantity, 0);
}
