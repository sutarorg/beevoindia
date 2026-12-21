import { isOnboardingDraft } from "@/lib/auth/draft";
import type { OnboardingDraft } from "@/lib/auth/contracts";
import { normalizeIndianNumber, validateAllOnboarding } from "@/lib/auth/validation";
import type { CheckoutCustomer, CheckoutIntentInput } from "@/lib/store/contracts";
import { normaliseCheckout, validateCheckout } from "@/lib/store/validation";
import { BackendError } from "./errors";
import { validIdempotencyKey } from "./crypto";

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BackendError("invalid_request", "Expected a JSON object.");
  }
  return value as Record<string, unknown>;
}

export function text(value: unknown, label: string, max: number, required = false): string {
  if (typeof value !== "string") throw new BackendError("invalid_request", `${label} must be text.`);
  const clean = value.trim();
  if (required && !clean) throw new BackendError("invalid_request", `${label} is required.`);
  if (clean.length > max) throw new BackendError("invalid_request", `${label} is too long.`);
  return clean;
}

export function uuid(value: unknown, label = "id"): string {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new BackendError("invalid_request", `${label} is not a valid UUID.`);
  }
  return value.toLowerCase();
}

export function idempotencyKey(value: unknown): string {
  if (!validIdempotencyKey(value)) throw new BackendError("invalid_request", "A valid Idempotency-Key header is required.");
  return value;
}

export function checkoutInput(value: unknown): CheckoutIntentInput {
  const root = record(value);
  const customerValue = record(root.customer);
  const customer: CheckoutCustomer = normaliseCheckout({
    fullName: typeof customerValue.fullName === "string" ? customerValue.fullName : "",
    phone: typeof customerValue.phone === "string" ? customerValue.phone : "",
    email: typeof customerValue.email === "string" ? customerValue.email : "",
    addressLine1: typeof customerValue.addressLine1 === "string" ? customerValue.addressLine1 : "",
    addressLine2: typeof customerValue.addressLine2 === "string" ? customerValue.addressLine2 : "",
    locality: typeof customerValue.locality === "string" ? customerValue.locality : "",
    city: typeof customerValue.city === "string" ? customerValue.city : "",
    state: typeof customerValue.state === "string" ? customerValue.state : "",
    pincode: typeof customerValue.pincode === "string" ? customerValue.pincode : "",
    note: typeof customerValue.note === "string" ? customerValue.note : "",
  });
  const errors = validateCheckout(customer);
  if (Object.keys(errors).length) throw new BackendError("invalid_request", "Check the customer contact and delivery details.");
  if (!Array.isArray(root.items) || root.items.length < 1 || root.items.length > 50) {
    throw new BackendError("invalid_request", "An order request must contain between 1 and 50 items.");
  }
  const seen = new Set<string>();
  const items = root.items.map((value) => {
    const item = record(value);
    const productId = text(item.productId, "Product", 160, true);
    const variantId = text(item.variantId, "Variant", 200, true);
    if (typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new BackendError("invalid_request", "Each quantity must be a whole number from 1 to 99.");
    }
    const key = `${productId}:${variantId ?? ""}`;
    if (seen.has(key)) throw new BackendError("invalid_request", "Duplicate product variants are not allowed.");
    seen.add(key);
    return { productId, variantId, quantity: item.quantity };
  });
  // Deliberately ignore browser-supplied prices, totals, stock, shipping and
  // payment fields. A discount is only a code; the database calculates its
  // amount from authoritative product/target data.
  const discountCode = root.discountCode === undefined || root.discountCode === null || root.discountCode === ""
    ? undefined
    : text(root.discountCode, "Discount code", 40, true).toUpperCase();
  if (discountCode && !/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(discountCode)) {
    throw new BackendError("invalid_request", "Invalid discount code.");
  }
  return { items, customer, ...(discountCode ? { discountCode } : {}) };
}

const PHYSICAL_CATEGORIES = new Set(["clothing", "jewellery", "handmade", "home", "beauty", "food", "other-physical"]);

/** Durable drafts never retain browser data URLs or other local-only media. */
export function onboardingDraft(value: unknown, requireComplete = false): OnboardingDraft {
  if (!isOnboardingDraft(value)) throw new BackendError("invalid_request", "The onboarding draft is incomplete or invalid.");
  const draft = value as OnboardingDraft;
  const clean: OnboardingDraft = {
    ...draft,
    currentStep: draft.currentStep,
    furthestStep: draft.furthestStep,
    business: {
      name: text(draft.business.name, "Business name", 120),
      category: text(draft.business.category, "Category", 40),
      contactName: text(draft.business.contactName, "Contact name", 120),
    },
    store: {
      displayName: text(draft.store.displayName, "Store name", 120),
      slug: text(draft.store.slug, "Store slug", 48).toLowerCase(),
      description: text(draft.store.description, "Store description", 2000),
      // Local data URLs are preview-only and are never persisted or published.
      logo: null,
    },
    contact: {
      whatsappCountryCode: "+91",
      whatsappNumber: normalizeIndianNumber(text(draft.contact.whatsappNumber, "WhatsApp number", 30)),
      businessEmail: text(draft.contact.businessEmail, "Business email", 254).toLowerCase(),
      businessPhone: text(draft.contact.businessPhone, "Business phone", 30),
    },
    product: {
      name: text(draft.product.name, "Product name", 160),
      description: text(draft.product.description, "Product description", 3000),
      price: text(draft.product.price, "Product price", 30),
    },
    plan: draft.plan,
    paymentOrderId: draft.paymentOrderId,
    updatedAt: null,
  };
  if (clean.business.category && !PHYSICAL_CATEGORIES.has(clean.business.category)) throw new BackendError("invalid_request", "Choose a physical-product category.");
  if (requireComplete) {
    const errors = validateAllOnboarding(clean);
    if (Object.keys(errors).length) throw new BackendError("invalid_request", "Complete every onboarding step before submission.");
  }
  return clean;
}

export function pagination(searchParams: URLSearchParams) {
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("pageSize") || "10");
  if (!Number.isInteger(page) || page < 1 || page > 10000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new BackendError("invalid_request", "Invalid pagination values.");
  }
  return { page, pageSize, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}

export function paginationResult<T>(items: T[], page: number, pageSize: number, total: number) {
  return {
    items,
    pagination: { page, pageSize, total, totalPages: total === 0 ? 0 : Math.ceil(total / pageSize) },
  };
}
