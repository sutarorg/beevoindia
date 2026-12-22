import type {
  CheckoutIntentInput,
  CheckoutIntentResponse,
  OrderConfirmationResponse,
  OrderEvent,
  OrderEventType,
  OrderStatus,
  PublicOrder,
  PublicOrderItem,
  StoreApiFailureCode,
  StoreApiResult,
  TrackedOrderResponse,
} from "./contracts";
import { GENERIC_ORDER_LOOKUP_MESSAGE, ORDER_REFERENCE_PATTERN, STORE_TOKEN_PATTERN } from "./contracts";
import { isStoreImage } from "./cart";

const ORDER_EVENT_TYPES = new Set<OrderEventType>([
  "request_saved",
  "whatsapp_opened",
  "message_sent",
  "seller_confirmed",
  "cancelled",
]);
const ORDER_STATUSES = new Set<OrderStatus>([...ORDER_EVENT_TYPES, "cancelled"]);

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown, max = 200): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= max ? value : null;
}

function minor(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function date(value: unknown): string | null {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : null;
}

function image(value: unknown) {
  return value === null || isStoreImage(value) ? value as PublicOrderItem["image"] : undefined;
}

function event(value: unknown): OrderEvent | null {
  const input = record(value);
  if (!input || !ORDER_EVENT_TYPES.has(input.type as OrderEventType)) return null;
  const at = date(input.at);
  return at ? { type: input.type as OrderEventType, at } : null;
}

function orderItem(value: unknown): PublicOrderItem | null {
  const input = record(value);
  if (!input) return null;
  const productId = text(input.productId, 160);
  const productName = text(input.productName, 160);
  const quantity = input.quantity;
  const unitPriceMinor = minor(input.unitPriceMinor);
  const lineTotalMinor = minor(input.lineTotalMinor);
  const parsedImage = image(input.image);
  if (
    !productId || !productName || typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 ||
    unitPriceMinor === null || lineTotalMinor === null || lineTotalMinor !== unitPriceMinor * quantity || parsedImage === undefined
  ) return null;
  const variantId = input.variantId === null ? null : text(input.variantId, 200);
  const variantLabel = input.variantLabel === null ? null : text(input.variantLabel, 200);
  if ((input.variantId !== null && !variantId) || (input.variantLabel !== null && !variantLabel)) return null;
  return {
    productId,
    productName,
    variantId,
    variantLabel,
    quantity,
    unitPriceMinor,
    lineTotalMinor,
    image: parsedImage,
  };
}

/** Sanitize the complete order object; customer fields are never copied into the UI model. */
export function parsePublicOrder(value: unknown, expectedStoreSlug: string): PublicOrder | null {
  const input = record(value);
  if (!input) return null;
  const orderId = text(input.orderId, 160);
  const reference = typeof input.reference === "string" && ORDER_REFERENCE_PATTERN.test(input.reference) ? input.reference : null;
  const storeSlug = text(input.storeSlug, 120);
  const createdAt = date(input.createdAt);
  const subtotalMinor = minor(input.subtotalMinor);
  const hasDiscountFields = input.discountMinor !== undefined || input.totalMinor !== undefined;
  const discountMinor = hasDiscountFields ? minor(input.discountMinor) : undefined;
  const totalMinor = hasDiscountFields ? minor(input.totalMinor) : undefined;
  if (
    !orderId || !reference || storeSlug !== expectedStoreSlug || input.currency !== "INR" || !createdAt || subtotalMinor === null ||
    !ORDER_STATUSES.has(input.status as OrderStatus) || input.shippingStatus !== "seller_confirmation_required" ||
    !Array.isArray(input.items) || !Array.isArray(input.events) ||
    (hasDiscountFields && (discountMinor === null || totalMinor === null || discountMinor! > subtotalMinor || totalMinor !== subtotalMinor - discountMinor!))
  ) return null;
  const items = input.items.map(orderItem);
  const events = input.events.map(event);
  if (items.some((item) => item === null) || events.some((item) => item === null)) return null;
  const validItems = items as PublicOrderItem[];
  const validEvents = events as OrderEvent[];
  const subtotal = validItems.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  if (validItems.length === 0 || validItems.length > 50 || !Number.isSafeInteger(subtotal) || subtotal !== subtotalMinor) return null;
  if (validEvents.length === 0 || validEvents.length > 100 || validEvents[0]?.type !== "request_saved" || validEvents.slice(1).some((item) => item.type === "request_saved")) return null;
  for (let index = 1; index < validEvents.length; index += 1) {
    if (Date.parse(validEvents[index - 1].at) > Date.parse(validEvents[index].at)) return null;
  }
  if (validEvents.at(-1)?.type !== input.status) return null;
  return {
    orderId,
    reference,
    storeSlug,
    currency: "INR",
    status: input.status as OrderStatus,
    createdAt,
    items: validItems,
    subtotalMinor,
    ...(hasDiscountFields ? { discountMinor: discountMinor!, totalMinor: totalMinor! } : {}),
    shippingStatus: "seller_confirmation_required",
    events: validEvents,
  };
}

function handoffUrl(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    // A server-issued chat link must not carry customer data in its query or fragment.
    if (url.protocol !== "https:" || url.hostname !== "wa.me" || !/^\/[0-9]+\/?$/.test(url.pathname) || url.search || url.hash) {
      return undefined;
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

function failure(code: StoreApiFailureCode, message: string): StoreApiResult<never> {
  return { ok: false, code, message };
}

function orderResponse(value: unknown, storeSlug: string): OrderConfirmationResponse | null {
  const body = record(value);
  const order = body ? parsePublicOrder(body.order, storeSlug) : null;
  return order ? { order } : null;
}

function publicFailure(code: StoreApiFailureCode, lookup: boolean): StoreApiResult<never> {
  if (lookup && (code === "not_found" || code === "unauthorized")) {
    return failure("not_found", GENERIC_ORDER_LOOKUP_MESSAGE);
  }
  if (lookup) {
    const lookupMessages: Record<StoreApiFailureCode, string> = {
      not_configured: "The secure order service is not connected yet. No customer details were revealed.",
      network: "The secure order service could not be reached. No customer details were revealed.",
      invalid_response: "The secure order service returned an incomplete response. No customer details were revealed.",
      invalid_request: "The lookup could not be completed. No customer details were revealed.",
      not_found: GENERIC_ORDER_LOOKUP_MESSAGE,
      unauthorized: GENERIC_ORDER_LOOKUP_MESSAGE,
      service_unavailable: "The secure order service is unavailable. No customer details were revealed.",
    };
    return failure(code, lookupMessages[code]);
  }
  const messages: Record<StoreApiFailureCode, string> = {
    not_configured: "Customer ordering is not connected yet. No order was saved; your entries are preserved.",
    network: "The secure service could not be reached. No order was saved; your entries are preserved.",
    invalid_response: "The service returned an incomplete response. No confirmation was made; your entries are preserved.",
    invalid_request: "Some details need to be checked. Your entries are preserved.",
    not_found: "The request could not be completed. Your entries are preserved.",
    unauthorized: "This secure link is not valid or has expired. No customer details were shown.",
    service_unavailable: "The service is unavailable right now. No order was saved; your entries are preserved.",
  };
  return failure(code, messages[code]);
}

async function request<T>(
  path: string,
  init: RequestInit,
  parse: (value: unknown) => T | null,
  lookup = false,
): Promise<StoreApiResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    const payload: unknown = await response.json().catch(() => null);
    const body = record(payload);
    const responseCode: string | null = typeof body?.code === "string" ? body.code : null;
    if (!response.ok || body?.ok === false) {
      const code: StoreApiFailureCode = response.status === 404 || responseCode === "not_found" || responseCode === "expired_link" || responseCode === "invalid_link"
        ? "not_found"
        : responseCode && ["not_configured", "network", "invalid_response", "invalid_request", "unauthorized", "service_unavailable"].includes(responseCode)
          ? responseCode as StoreApiFailureCode
          : "service_unavailable";
      return publicFailure(code, lookup);
    }
    if (!body || body.ok !== true) return publicFailure("invalid_response", lookup);
    const data = parse(body.data);
    if (data === null) return publicFailure("invalid_response", lookup);
    return { ok: true, data };
  } catch {
    return publicFailure("network", lookup);
  }
}

function storePath(storeSlug: string, suffix: string) {
  return `/api/store/v1/stores/${encodeURIComponent(storeSlug)}${suffix}`;
}

export function createCheckoutIntent(
  storeSlug: string,
  input: CheckoutIntentInput,
  idempotencyKey: string,
): Promise<StoreApiResult<CheckoutIntentResponse>> {
  return request(storePath(storeSlug, "/checkout-intents"), {
    method: "POST",
    body: JSON.stringify(input),
    headers: { "Idempotency-Key": idempotencyKey },
  }, (value) => {
    const body = record(value);
    if (!body || "accessToken" in body) return null;
    const order = parsePublicOrder(body.order, storeSlug);
    const handoff = handoffUrl(body.handoffUrl);
    return order && handoff !== undefined ? { order, handoffUrl: handoff } : null;
  });
}

/** Legacy links exchange their raw token once. New checkout never calls this
 * function and never places a bearer token in a confirmation/tracking body. */
export function exchangeOrderAccess(
  storeSlug: string,
  reference: string,
  token: string,
): Promise<StoreApiResult<OrderConfirmationResponse>> {
  if (!STORE_TOKEN_PATTERN.test(token) || !ORDER_REFERENCE_PATTERN.test(reference)) return Promise.resolve(failure("not_found", GENERIC_ORDER_LOOKUP_MESSAGE));
  return request(storePath(storeSlug, "/orders/exchange"), {
    method: "POST",
    body: JSON.stringify({ reference, accessToken: token }),
  }, (value) => orderResponse(value, storeSlug), true);
}

export function getOrderConfirmation(
  storeSlug: string,
  reference: string,
  legacyToken?: string,
): Promise<StoreApiResult<OrderConfirmationResponse>> {
  if (!ORDER_REFERENCE_PATTERN.test(reference)) return Promise.resolve(failure("not_found", GENERIC_ORDER_LOOKUP_MESSAGE));
  if (legacyToken !== undefined) return exchangeOrderAccess(storeSlug, reference, legacyToken);
  return request(storePath(storeSlug, "/orders/confirmation"), {
    method: "POST",
    body: JSON.stringify({ reference }),
  }, (value) => orderResponse(value, storeSlug), true);
}

export function trackOrder(
  storeSlug: string,
  reference: string,
  legacyToken?: string,
): Promise<StoreApiResult<TrackedOrderResponse>> {
  if (!ORDER_REFERENCE_PATTERN.test(reference)) return Promise.resolve(failure("not_found", GENERIC_ORDER_LOOKUP_MESSAGE));
  if (legacyToken !== undefined) return exchangeOrderAccess(storeSlug, reference, legacyToken);
  return request(storePath(storeSlug, "/orders/track"), {
    method: "POST",
    body: JSON.stringify({ reference }),
  }, (value) => orderResponse(value, storeSlug), true);
}
