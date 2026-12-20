const PRODUCT_DRAFT_PREFIX = "beevo.seller.product-draft.v1";

export function productDraftStorageKey(ownerEmail: string, productId: string) {
  const owner = encodeURIComponent(ownerEmail.trim().toLowerCase());
  return `${PRODUCT_DRAFT_PREFIX}:${owner}:${encodeURIComponent(productId || "new")}`;
}

/** Tab-only, owner-scoped draft storage. Never use localStorage for private seller records. */
export function readProductDraft(ownerEmail: string, productId: string): string | null {
  if (typeof window === "undefined" || !ownerEmail) return null;
  try {
    return window.sessionStorage.getItem(productDraftStorageKey(ownerEmail, productId));
  } catch {
    return null;
  }
}

export function writeProductDraft(ownerEmail: string, productId: string, value: unknown): boolean {
  if (typeof window === "undefined" || !ownerEmail) return false;
  try {
    window.sessionStorage.setItem(productDraftStorageKey(ownerEmail, productId), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearProductDraft(ownerEmail: string, productId: string) {
  if (typeof window === "undefined" || !ownerEmail) return;
  try {
    window.sessionStorage.removeItem(productDraftStorageKey(ownerEmail, productId));
  } catch {
    // The open editor remains usable if browser storage is unavailable.
  }
}
