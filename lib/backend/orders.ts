import type {
  OrderEvent,
  OrderEventType,
  OrderStatus,
  PublicOrder,
  PublicOrderItem,
} from "@/lib/store/contracts";
import { ORDER_REFERENCE_PATTERN, STORE_TOKEN_PATTERN } from "@/lib/store/contracts";

export type OrderItemRow = {
  id: string;
  product_id: string;
  product_name: string;
  variant_id: string | null;
  variant_label: string | null;
  quantity: number;
  unit_price_minor: number;
  line_total_minor: number;
  image_media_id: string | null;
  image_alt?: string | null;
  image_width?: number | null;
  image_height?: number | null;
};

export type OrderEventRow = {
  id: string;
  type: OrderEventType;
  at: string;
};

export type OrderRow = {
  id: string;
  reference: string;
  store_slug: string;
  status: OrderStatus;
  created_at: string;
  subtotal_minor: number;
  discount_minor?: number | null;
  total_minor?: number | null;
  currency: "INR";
  shipping_status: "seller_confirmation_required";
};

const EVENT_TYPES = new Set<OrderEventType>(["request_saved", "whatsapp_opened", "message_sent", "seller_confirmed", "cancelled"]);
const STATUSES = new Set<OrderStatus>(["request_saved", "whatsapp_opened", "message_sent", "seller_confirmed", "cancelled"]);

function image(item: OrderItemRow): PublicOrderItem["image"] {
  if (!item.image_media_id || !item.image_width || !item.image_height || !item.image_alt) return null;
  return {
    src: `/api/media/${item.image_media_id}`,
    alt: item.image_alt,
    width: item.image_width,
    height: item.image_height,
  };
}

/** Explicit allow-list mapping: private customer JSON never crosses this function. */
export function toPublicOrder(row: OrderRow, items: OrderItemRow[], events: OrderEventRow[]): PublicOrder {
  if (!STATUSES.has(row.status) || !ORDER_REFERENCE_PATTERN.test(row.reference) || row.currency !== "INR" || row.shipping_status !== "seller_confirmation_required") {
    throw new Error("Unsafe order state");
  }
  const publicItems = items.map((item): PublicOrderItem => ({
    productId: item.product_id,
    productName: item.product_name,
    variantId: item.variant_id,
    variantLabel: item.variant_label,
    quantity: item.quantity,
    unitPriceMinor: item.unit_price_minor,
    lineTotalMinor: item.line_total_minor,
    image: image(item),
  }));
  if (events.length === 0 || events.length > 100 || events.some((event) => !EVENT_TYPES.has(event.type) || !Number.isFinite(Date.parse(event.at)))) {
    throw new Error("Unsafe order event history");
  }
  const publicEvents = [...events]
    .map((event): OrderEvent => ({ type: event.type, at: event.at }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!publicItems.length || publicEvents[0]?.type !== "request_saved" || publicEvents.slice(1).some((event) => event.type === "request_saved") || publicEvents.at(-1)?.type !== row.status) {
    throw new Error("Incomplete or inconsistent order history");
  }
  const subtotal = publicItems.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  if (subtotal !== row.subtotal_minor) throw new Error("Order total mismatch");
  const discountMinor = row.discount_minor ?? 0;
  const totalMinor = row.total_minor ?? subtotal - discountMinor;
  if (!Number.isSafeInteger(discountMinor) || !Number.isSafeInteger(totalMinor) || discountMinor < 0 || discountMinor > subtotal || totalMinor !== subtotal - discountMinor) {
    throw new Error("Order discount or total mismatch");
  }
  return {
    orderId: row.id,
    reference: row.reference,
    storeSlug: row.store_slug,
    currency: "INR",
    status: row.status,
    createdAt: row.created_at,
    items: publicItems,
    subtotalMinor: subtotal,
    discountMinor,
    totalMinor,
    shippingStatus: "seller_confirmation_required",
    events: publicEvents,
  };
}

export function validCheckoutResult(value: unknown, storeSlug: string) {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  if (typeof result.accessToken !== "string" || !STORE_TOKEN_PATTERN.test(result.accessToken)) return null;
  if (typeof result.handoffUrl !== "string" && result.handoffUrl !== null) return null;
  if (result.handoffUrl) {
    try {
      const url = new URL(result.handoffUrl);
      if (url.protocol !== "https:" || url.hostname !== "wa.me" || !/^\/[0-9]+\/?$/.test(url.pathname) || url.search || url.hash) return null;
    } catch {
      return null;
    }
  }
  const order = result.order as PublicOrder | undefined;
  if (!order || order.storeSlug !== storeSlug || !order.orderId || !ORDER_REFERENCE_PATTERN.test(order.reference) || order.currency !== "INR" || order.shippingStatus !== "seller_confirmation_required" || !Array.isArray(order.items) || order.items.length === 0 || !Array.isArray(order.events) || order.events.length === 0) return null;
  return result as { order: PublicOrder; accessToken: string; handoffUrl: string | null };
}
