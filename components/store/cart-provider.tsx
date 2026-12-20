"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { CartItem } from "@/lib/store/contracts";
import {
  addCartItem,
  cartCount,
  cartStorageKey,
  cartSubtotalMinor,
  parseCartSnapshot,
  removeCartItem,
  updateCartItemQuantity,
} from "@/lib/store/cart";

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotalMinor: number;
  restored: boolean;
  storageError: string | null;
  addItem: (item: CartItem) => void;
  updateQuantity: (productId: string, variantId: string, quantity: number) => void;
  removeItem: (productId: string, variantId: string) => void;
  restoreItem: (item: CartItem) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function StoreCartProvider({ storeSlug, children }: { storeSlug: string; children: ReactNode }) {
  const storageKey = cartStorageKey(storeSlug);
  const [items, setItems] = useState<CartItem[]>([]);
  const [restored, setRestored] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const itemsRef = useRef<CartItem[]>([]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      try {
        const next = event.newValue ? parseCartSnapshot(JSON.parse(event.newValue), storeSlug) : [];
        itemsRef.current = next;
        setItems(next);
      } catch {
        setStorageError("Another tab changed this cart with unreadable data. Your current cart was kept.");
      }
    };
    window.addEventListener("storage", onStorage);
    // Browser storage is an external system; restore after the subscription is installed.
    const timer = window.setTimeout(() => {
      let loaded: CartItem[] = [];
      try {
        const raw = window.localStorage.getItem(storageKey);
        loaded = raw ? parseCartSnapshot(JSON.parse(raw), storeSlug) : [];
      } catch {
        setStorageError("Browser storage is unavailable. You can still browse, but cart changes may not persist.");
      }
      itemsRef.current = loaded;
      setItems(loaded);
      setRestored(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, [storageKey, storeSlug]);

  const commit = useCallback((next: CartItem[]) => {
    const previous = itemsRef.current;
    itemsRef.current = next;
    setItems(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, storeSlug, items: next }));
      setStorageError(null);
    } catch {
      itemsRef.current = previous;
      setItems(previous);
      setStorageError("This change could not be saved in your browser. The previous cart was restored.");
    }
  }, [storageKey, storeSlug]);

  const addItem = useCallback((item: CartItem) => {
    commit(addCartItem(itemsRef.current, item));
  }, [commit]);

  const updateQuantity = useCallback((productId: string, variantId: string, quantity: number) => {
    commit(updateCartItemQuantity(itemsRef.current, productId, variantId, quantity));
  }, [commit]);

  const removeItem = useCallback((productId: string, variantId: string) => {
    commit(removeCartItem(itemsRef.current, productId, variantId));
  }, [commit]);

  const restoreItem = useCallback((item: CartItem) => {
    commit(addCartItem(itemsRef.current, item));
  }, [commit]);

  const clearCart = useCallback(() => commit([]), [commit]);

  const value = useMemo<CartContextValue>(() => ({
    items,
    count: cartCount(items),
    subtotalMinor: cartSubtotalMinor(items),
    restored,
    storageError,
    addItem,
    updateQuantity,
    removeItem,
    restoreItem,
    clearCart,
  }), [items, restored, storageError, addItem, updateQuantity, removeItem, restoreItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useStoreCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useStoreCart must be used inside StoreCartProvider");
  return context;
}
