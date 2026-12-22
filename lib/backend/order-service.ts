import { randomBytes } from "node:crypto";
import type {
  CheckoutIntentResponse,
  OrderConfirmationResponse,
  OrderEventType,
  OrderStatus,
  PublicOrder,
} from "@/lib/store/contracts";
import type {
  SellerOrder,
  SellerOrderListItem,
  SellerOrderStatus,
  SellerPayment,
} from "@/lib/seller/contracts";
import { GENERIC_ORDER_LOOKUP_MESSAGE, ORDER_REFERENCE_PATTERN } from "@/lib/store/contracts";
import { parsePublicOrder } from "@/lib/store/client";
import { BackendError } from "./errors";
import { createAdminClient, type DbClient } from "./supabase";
import { checkoutAccessToken, hashAccessToken, newOrderReference, payloadHash, safeTokenHashEqual, validAccessToken } from "./crypto";
import { checkoutInput, idempotencyKey as parseIdempotencyKey, record, text } from "./validation";
import { toPublicOrder, validCheckoutResult, type OrderEventRow, type OrderItemRow, type OrderRow } from "./orders";
import { paginationResult } from "./validation";

export type BackendCheckoutIntentResponse = CheckoutIntentResponse & { accessToken: string };

function admin() {
  return createAdminClient();
}

function genericLookup(): never {
  throw new BackendError("not_found", GENERIC_ORDER_LOOKUP_MESSAGE, { status: 404 });
}

async function storeBySlug(client: DbClient, slug: string) {
  const { data, error } = await client.from("stores").select("id, slug, whatsapp_number, publication_status, lifecycle_status").eq("slug", slug).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The store could not be loaded.", { cause: error });
  return data;
}

async function orderBundle(client: DbClient, orderId: string) {
  const { data: order, error } = await client.from("orders").select("id, reference, store_id, status, created_at, subtotal_minor, discount_amount_minor, total_minor, currency, shipping_status, access_token_hash").eq("id", orderId).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The order could not be loaded.", { cause: error });
  if (!order) return null;
  const { data: store, error: storeError } = await client.from("stores").select("id, slug").eq("id", order.store_id).maybeSingle();
  if (storeError) throw new BackendError("service_unavailable", "The order store could not be loaded.", { cause: storeError });
  if (!store) return null;
  const [{ data: itemRows, error: itemError }, { data: eventRows, error: eventError }] = await Promise.all([
    client.from("order_items").select("*").eq("order_id", orderId).order("position", { ascending: true }),
    client.from("order_events").select("id, type, at").eq("order_id", orderId).order("at", { ascending: true }),
  ]);
  if (itemError || eventError) throw new BackendError("service_unavailable", "The order details could not be loaded.", { cause: itemError || eventError });
  const mediaIds = [...new Set((itemRows ?? []).map((item) => item.image_media_id).filter((id): id is string => typeof id === "string"))];
  const { data: mediaRows, error: mediaError } = mediaIds.length
    ? await client.from("media_assets").select("id, alt, width, height").in("id", mediaIds)
    : { data: [], error: null };
  if (mediaError) throw new BackendError("service_unavailable", "The order media could not be loaded.", { cause: mediaError });
  const media = new Map((mediaRows ?? []).map((row) => [row.id, row]));
  const items: OrderItemRow[] = (itemRows ?? []).map((item) => {
    const image = item.image_media_id ? media.get(item.image_media_id) : null;
    return {
      id: item.id,
      product_id: item.product_id,
      product_name: item.product_name,
      variant_id: item.variant_id,
      variant_label: item.variant_label,
      quantity: item.quantity,
      unit_price_minor: item.unit_price_minor,
      line_total_minor: item.line_total_minor,
      image_media_id: item.image_media_id,
      image_alt: image?.alt ?? null,
      image_width: image?.width ?? null,
      image_height: image?.height ?? null,
    };
  });
  const events: OrderEventRow[] = (eventRows ?? []).map((event) => ({ id: event.id, type: event.type as OrderEventType, at: event.at }));
  const row: OrderRow = {
    id: order.id,
    reference: order.reference,
    store_slug: store.slug,
    status: order.status as OrderStatus,
    created_at: order.created_at,
    subtotal_minor: order.subtotal_minor,
    discount_minor: order.discount_amount_minor,
    total_minor: order.total_minor,
    currency: order.currency,
    shipping_status: order.shipping_status,
  };
  return { order, store, row, items, events };
}

function publicBundle(bundle: NonNullable<Awaited<ReturnType<typeof orderBundle>>>): PublicOrder {
  return toPublicOrder(bundle.row, bundle.items, bundle.events);
}

export async function createCheckoutIntent(storeSlug: string, inputValue: unknown, keyValue: unknown): Promise<BackendCheckoutIntentResponse> {
  const input = checkoutInput(inputValue);
  const key = parseIdempotencyKey(keyValue);
  const client = admin();
  const store = await storeBySlug(client, storeSlug);
  if (!store || store.publication_status !== "published" || store.lifecycle_status !== "active") throw new BackendError("not_found", "This store is not available.");
  const accessToken = checkoutAccessToken(store.id, key);
  const tokenHash = hashAccessToken(accessToken);
  const reference = newOrderReference();
  const requestHash = payloadHash(input);
  const { data, error } = await client.rpc("beevo_checkout_intent", {
    p_store_slug: storeSlug,
    p_items: input.items,
    p_customer: input.customer,
    p_idempotency_key: key,
    p_request_hash: requestHash,
    p_access_token_hash: tokenHash,
    p_reference: reference,
    p_discount_code: input.discountCode ?? null,
  });
  if (error) {
    const conflict = error.code === "23505" || typeof error.message === "string" && error.message.includes("idempotency");
    const invalid = ["22023", "23514"].includes(error.code) || typeof error.message === "string" && error.message.includes("discount");
    throw new BackendError(conflict ? "conflict" : invalid ? "invalid_request" : "service_unavailable", conflict ? "This request key was already used with different details." : invalid ? "The order request or discount is not valid." : "The order request could not be saved. No confirmation was made.", { cause: error });
  }
  const result = data as { ok?: boolean; order_id?: string; handoff_url?: string | null; error?: string; message?: string } | null;
  if (result?.ok === false || result?.error) {
    const code = result.error === "conflict" ? "conflict" : result.error === "not_found" ? "not_found" : result.error === "reconciliation_required" ? "reconciliation_required" : "invalid_request";
    const message = code === "conflict" ? "This request key was already used with different details." : code === "not_found" ? "This store is not available." : code === "reconciliation_required" ? "The original order could not be reconciled." : "The order request or discount is not valid.";
    throw new BackendError(code, message);
  }
  if (!result?.order_id) throw new BackendError("service_unavailable", "The order service returned an incomplete confirmation.");
  const bundle = await orderBundle(client, result.order_id);
  if (!bundle) throw new BackendError("service_unavailable", "The saved order could not be confirmed.");
  if (!validAccessToken(accessToken) || !safeTokenHashEqual(hashAccessToken(accessToken), bundle.order.access_token_hash)) {
    throw new BackendError("reconciliation_required", "The order access token could not be reconciled. Do not retry with a new order.");
  }
  const order = parsePublicOrder(publicBundle(bundle), storeSlug);
  if (!order) throw new BackendError("service_unavailable", "The saved order response was incomplete.");
  const response = { order, accessToken, handoffUrl: result.handoff_url ?? null };
  if (!validCheckoutResult(response, storeSlug)) throw new BackendError("reconciliation_required", "The order confirmation could not be safely validated.");
  return response;
}

export const ORDER_SESSION_TTL_SECONDS = 3600;
export const ORDER_SESSION_COOKIE_PREFIX = "beevo_order_";
const ORDER_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type IssuedOrderSession = {
  token: string;
  expiresAt: string;
  orderId: string;
  reference: string;
};

function newOrderSessionToken() {
  return randomBytes(32).toString("base64url");
}

function sessionExpiry() {
  return new Date(Date.now() + ORDER_SESSION_TTL_SECONDS * 1000).toISOString();
}

function sessionResult(value: unknown): { order_id: string; expires_at: string } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  if (result.ok !== true || typeof result.order_id !== "string" || !ORDER_ID_PATTERN.test(result.order_id) || typeof result.expires_at !== "string" || !Number.isFinite(Date.parse(result.expires_at))) return null;
  return { order_id: result.order_id, expires_at: result.expires_at };
}

/** Issue a cookie session for an already reconciled checkout. The raw checkout
 * token stays inside this server function and is never returned by the route. */
export async function createOrderSession(storeSlug: string, orderId: string, accessToken: string): Promise<IssuedOrderSession> {
  if (!validAccessToken(accessToken)) throw new BackendError("invalid_request", "The checkout access token is invalid.");
  const client = admin();
  const store = await storeBySlug(client, storeSlug);
  if (!store) genericLookup();
  const { data: order, error } = await client.from("orders").select("id, store_id, reference, access_token_hash").eq("id", orderId).eq("store_id", store.id).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The order session could not be created.", { cause: error });
  if (!order || !safeTokenHashEqual(hashAccessToken(accessToken), order.access_token_hash)) {
    throw new BackendError("reconciliation_required", "The checkout access token could not be reconciled. Do not retry with a new order.");
  }
  const token = newOrderSessionToken();
  const { data, error: sessionError } = await client.rpc("beevo_create_order_session", {
    p_order_id: order.id,
    p_store_id: store.id,
    p_session_token_hash: hashAccessToken(token),
    p_expires_at: sessionExpiry(),
  });
  if (sessionError) throw new BackendError("service_unavailable", "The secure order session could not be created.", { cause: sessionError });
  const result = sessionResult(data);
  if (!result || result.order_id !== order.id) throw new BackendError("service_unavailable", "The order session response was incomplete.");
  return { token, expiresAt: result.expires_at, orderId: order.id, reference: order.reference };
}

/** Exchange an older raw-token link once and return a cookie session plus the
 * sanitized order. The route strips the session before sending JSON. */
export async function exchangeOrderAccess(storeSlug: string, reference: string, token: string): Promise<OrderConfirmationResponse & { session: IssuedOrderSession }> {
  if (!validAccessToken(token) || typeof reference !== "string" || !ORDER_REFERENCE_PATTERN.test(reference)) genericLookup();
  const client = admin();
  const store = await storeBySlug(client, storeSlug);
  if (!store) genericLookup();
  const sessionToken = newOrderSessionToken();
  const { data, error } = await client.rpc("beevo_exchange_order_access", {
    p_store_id: store.id,
    p_reference: reference,
    p_exchange_token_hash: hashAccessToken(token),
    p_session_token_hash: hashAccessToken(sessionToken),
    p_expires_at: sessionExpiry(),
  });
  if (error) throw new BackendError("service_unavailable", "The secure order link could not be exchanged.", { cause: error });
  const result = sessionResult(data);
  if (!result) genericLookup();
  const bundle = await orderBundle(client, result.order_id);
  if (!bundle || bundle.store.slug !== storeSlug || bundle.order.reference !== reference || bundle.order.id !== result.order_id) genericLookup();
  const parsed = parsePublicOrder(publicBundle(bundle), storeSlug);
  if (!parsed) genericLookup();
  return { order: parsed, session: { token: sessionToken, expiresAt: result.expires_at, orderId: result.order_id, reference } };
}

async function orderForSession(storeSlug: string, reference: string, sessionToken: string): Promise<OrderConfirmationResponse> {
  if (!validAccessToken(sessionToken) || typeof reference !== "string" || !ORDER_REFERENCE_PATTERN.test(reference)) genericLookup();
  const client = admin();
  const store = await storeBySlug(client, storeSlug);
  if (!store) genericLookup();
  const { data, error } = await client.rpc("beevo_consume_order_session", {
    p_store_id: store.id,
    p_reference: reference,
    p_session_token_hash: hashAccessToken(sessionToken),
  });
  if (error) throw new BackendError("service_unavailable", "The secure order session could not be checked.", { cause: error });
  const result = data as { ok?: boolean; order_id?: string; error?: string } | null;
  if (!result?.ok || typeof result.order_id !== "string" || !ORDER_ID_PATTERN.test(result.order_id)) genericLookup();
  const bundle = await orderBundle(client, result.order_id);
  if (!bundle || bundle.store.slug !== storeSlug || bundle.order.reference !== reference || bundle.order.id !== result.order_id) genericLookup();
  const parsed = parsePublicOrder(publicBundle(bundle), storeSlug);
  if (!parsed) genericLookup();
  return { order: parsed };
}

export async function getOrderConfirmationBySession(storeSlug: string, reference: string, sessionToken: string): Promise<OrderConfirmationResponse> {
  return orderForSession(storeSlug, reference, sessionToken);
}

export async function trackOrderBySession(storeSlug: string, reference: string, sessionToken: string): Promise<OrderConfirmationResponse> {
  return orderForSession(storeSlug, reference, sessionToken);
}

function sellerStatus(publicStatus: OrderStatus, storedStatus?: unknown): SellerOrderStatus {
  if (storedStatus === "new" || storedStatus === "confirmed" || storedStatus === "processing" || storedStatus === "completed" || storedStatus === "cancelled") {
    return storedStatus;
  }
  if (publicStatus === "cancelled") return "cancelled";
  if (publicStatus === "seller_confirmed") return "confirmed";
  return "new";
}

async function sellerStore(client: DbClient, sellerId: string) {
  const { data, error } = await client.from("stores").select("id, slug").eq("seller_id", sellerId).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The seller store could not be loaded.", { cause: error });
  return data;
}

function customerAddress(customer: Record<string, unknown>) {
  return [customer.addressLine1, customer.addressLine2, customer.locality, customer.city, customer.state, customer.pincode]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(", ");
}

function sellerPayment(row: Record<string, unknown>): SellerPayment {
  return {
    id: String(row.id),
    amount: Number(row.amount_minor) / 100,
    method: row.method as SellerPayment["method"],
    date: String(row.payment_date),
    note: typeof row.note === "string" ? row.note : "",
    recordedAt: String(row.recorded_at),
  };
}

export async function getSellerOrder(client: DbClient, sellerId: string, orderId: string): Promise<SellerOrder> {
  const store = await sellerStore(client, sellerId);
  if (!store) throw new BackendError("not_found", "Order not found.");
  const { data: order, error } = await client.from("orders").select("*").eq("id", orderId).eq("store_id", store.id).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The order could not be loaded.", { cause: error });
  if (!order) throw new BackendError("not_found", "Order not found.");
  const [{ data: items, error: itemError }, { data: payments, error: paymentError }, { data: history, error: historyError }] = await Promise.all([
    client.from("order_items").select("*").eq("order_id", orderId).order("position"),
    client.from("seller_order_payments").select("*").eq("order_id", orderId).eq("seller_id", sellerId).order("recorded_at"),
    client.from("seller_order_status_history").select("*").eq("order_id", orderId).order("created_at"),
  ]);
  if (itemError || paymentError || historyError) throw new BackendError("service_unavailable", "The order details could not be loaded.");
  const customer = (order.customer ?? {}) as Record<string, unknown>;
  const paymentRows = (payments ?? []).map(sellerPayment);
  const reportedMinor = paymentRows.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
  const requestedMinor = Number(order.total_minor ?? order.subtotal_minor);
  const status = sellerStatus(order.status as OrderStatus, order.seller_status);
  const list: SellerOrderListItem = {
    id: order.id,
    reference: order.reference,
    customerName: typeof customer.fullName === "string" ? customer.fullName : "",
    phone: typeof customer.phone === "string" ? customer.phone : "",
    itemCount: (items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0),
    requestedTotal: requestedMinor / 100,
    createdAt: order.created_at,
    status,
    sellerReportedAmount: reportedMinor / 100,
    outstandingBalance: Math.max(0, requestedMinor - reportedMinor) / 100,
  };
  return {
    ...list,
    email: typeof customer.email === "string" && customer.email ? customer.email : null,
    deliveryAddress: customerAddress(customer),
    notes: typeof customer.note === "string" ? customer.note : "",
    items: (items ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      productName: item.product_name,
      variantId: item.variant_id,
      variantLabel: item.variant_label,
      quantity: item.quantity,
      unitPrice: Number(item.unit_price_minor) / 100,
      lineTotal: Number(item.line_total_minor) / 100,
      imageUrl: item.image_media_id ? `/api/media/${item.image_media_id}` : null,
    })),
    statusHistory: (history ?? []).map((event) => ({ id: event.id, status: event.status as SellerOrderStatus, note: event.note ?? "", createdAt: event.created_at })),
    payments: paymentRows,
  };
}

export async function listSellerOrders(client: DbClient, sellerId: string, page: number, pageSize: number, search: string, status: string) {
  const store = await sellerStore(client, sellerId);
  if (!store) return paginationResult<SellerOrderListItem>([], page, pageSize, 0);
  if (status && !["new", "confirmed", "processing", "completed", "cancelled"].includes(status)) throw new BackendError("invalid_request", "Invalid order status filter.");
  let query = client.from("orders").select("id, reference, customer, subtotal_minor, total_minor, seller_status, status, created_at", { count: "exact" }).eq("store_id", store.id);
  if (status) query = query.eq("seller_status", status);
  const searchTerm = search.replace(/[^A-Za-z0-9@._+\- ]/g, " ").replace(/\s+/g, " ").trim();
  if (searchTerm) query = query.or(`reference.ilike.*${searchTerm}*,customer->>fullName.ilike.*${searchTerm}*,customer->>phone.ilike.*${searchTerm}*`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new BackendError("service_unavailable", "Orders could not be loaded.", { cause: error });
  const items: SellerOrderListItem[] = (data ?? []).map((order) => {
    const customer = (order.customer ?? {}) as Record<string, unknown>;
    return {
      id: order.id,
      reference: order.reference,
      customerName: typeof customer.fullName === "string" ? customer.fullName : "",
      phone: typeof customer.phone === "string" ? customer.phone : "",
      itemCount: 0,
      requestedTotal: Number(order.total_minor ?? order.subtotal_minor) / 100,
      createdAt: order.created_at,
      status: sellerStatus(order.status as OrderStatus, order.seller_status),
      sellerReportedAmount: 0,
      outstandingBalance: Number(order.subtotal_minor) / 100,
    };
  });
  // Aggregate item/payment values in bounded batches, never from browser input.
  const ids = items.map((item) => item.id);
  const batches: string[][] = [];
  for (let index = 0; index < ids.length; index += 100) batches.push(ids.slice(index, index + 100));
  const itemBatches = await Promise.all(batches.map((batch) => client.from("order_items").select("order_id, quantity").in("order_id", batch)));
  const paymentBatches = await Promise.all(batches.map((batch) => client.from("seller_order_payments").select("order_id, amount_minor").eq("seller_id", sellerId).in("order_id", batch)));
  for (const result of [...itemBatches, ...paymentBatches]) {
    if (result.error) throw new BackendError("service_unavailable", "Order details could not be loaded.", { cause: result.error });
  }
  const itemRows = itemBatches.flatMap((result) => result.data ?? []);
  const paymentRows = paymentBatches.flatMap((result) => result.data ?? []);
  for (const item of items) {
    item.itemCount = itemRows.filter((row) => row.order_id === item.id).reduce((sum, row) => sum + Number(row.quantity), 0);
    const reported = paymentRows.filter((row) => row.order_id === item.id).reduce((sum, row) => sum + Number(row.amount_minor), 0);
    item.sellerReportedAmount = reported / 100;
    item.outstandingBalance = Math.max(0, Math.round(item.requestedTotal * 100) - reported) / 100;
  }
  return paginationResult(items, page, pageSize, count ?? items.length);
}

export async function updateSellerOrderStatus(client: DbClient, sellerId: string, orderId: string, input: unknown, idempotencyKey?: string | null) {
  const body = record(input);
  const status = body.status;
  if (!["new", "confirmed", "processing", "completed", "cancelled"].includes(String(status))) throw new BackendError("invalid_request", "Invalid order status.");
  const note = body.note === undefined || body.note === null ? "" : text(body.note, "Status note", 1000);
  const { data, error } = await client.rpc("beevo_seller_order_status", {
    p_order_id: orderId,
    p_seller_id: sellerId,
    p_status: status,
    p_note: note,
    p_idempotency_key: idempotencyKey ?? (typeof body.idempotencyKey === "string" ? body.idempotencyKey : null),
  });
  if (error) throw new BackendError("service_unavailable", "The order status could not be updated.", { cause: error });
  if (!data?.ok) {
    const code = data?.error === "conflict" ? "conflict" : data?.error === "not_found" ? "not_found" : "invalid_request";
    throw new BackendError(code, data?.message || "The order status could not be updated.");
  }
  return getSellerOrder(client, sellerId, orderId);
}

export async function recordSellerPayment(client: DbClient, sellerId: string, orderId: string, input: unknown, idempotencyKey?: string | null) {
  const body = record(input);
  const rawAmount = body.amount;
  const amountText = typeof rawAmount === "number" && Number.isFinite(rawAmount) ? String(rawAmount) : typeof rawAmount === "string" ? rawAmount.trim() : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(amountText)) throw new BackendError("invalid_request", "Enter a valid positive INR amount with up to two decimals.");
  const amountMinor = Math.round(Number(amountText) * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > 100_000_000) throw new BackendError("invalid_request", "Enter a valid positive INR amount.");
  const method = body.method;
  if (!["cash", "upi", "bank_transfer", "other"].includes(String(method))) throw new BackendError("invalid_request", "Choose a payment method.");
  const paymentDate = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? new Date(`${body.date}T00:00:00.000Z`) : null;
  if (!paymentDate || !Number.isFinite(paymentDate.getTime()) || paymentDate.toISOString().slice(0, 10) !== body.date) {
    throw new BackendError("invalid_request", "Choose a valid payment date.");
  }
  const note = body.note === undefined || body.note === null ? "" : text(body.note, "Payment note", 1000);
  const { data, error } = await client.rpc("beevo_seller_order_payment", {
    p_order_id: orderId,
    p_seller_id: sellerId,
    p_amount_minor: amountMinor,
    p_method: method,
    p_payment_date: body.date,
    p_note: note,
    p_idempotency_key: idempotencyKey ?? (typeof body.idempotencyKey === "string" ? body.idempotencyKey : null),
  });
  if (error) throw new BackendError("service_unavailable", "The seller-reported payment could not be recorded.", { cause: error });
  if (!data?.ok) {
    const code = data?.error === "conflict" ? "conflict" : data?.error === "not_found" ? "not_found" : "invalid_request";
    throw new BackendError(code, data?.message || "The seller-reported payment could not be recorded.");
  }
  return sellerPayment(data.payment);
}

export { admin as orderAdminClient };
