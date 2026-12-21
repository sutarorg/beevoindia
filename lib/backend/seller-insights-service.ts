import type { SellerAnalytics, SellerOverview, SellerMetricSeries } from "@/lib/seller/contracts";
import { BackendError } from "./errors";
import { createUserClient, requireVerifiedSeller, type DbClient } from "./supabase";
import { listSellerProducts } from "./seller-service";
import { listSellerOrders } from "./order-service";

type Row = Record<string, unknown>;
type Ledger = { orders: Row[]; items: Row[]; payments: Row[]; events: Row[] };

const EVENT_ORDER = ["request_saved", "whatsapp_opened", "message_sent", "seller_confirmed", "cancelled"] as const;
const STATUS_ORDER = ["new", "confirmed", "processing", "completed", "cancelled"] as const;

async function context(): Promise<{ client: DbClient; sellerId: string }> {
  const client = await createUserClient();
  const { seller } = await requireVerifiedSeller(client);
  return { client, sellerId: seller.id };
}

async function rows(query: PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> {
  const { data, error } = await Promise.resolve(query);
  if (error) throw new BackendError("service_unavailable", "Seller insights could not be loaded.", { cause: error });
  return data ?? [];
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function amount(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new BackendError("service_unavailable", `${label} contains an invalid server amount.`);
  return value;
}

async function storeId(client: DbClient, sellerId: string): Promise<string | null> {
  const { data, error } = await client.from("stores").select("id").eq("seller_id", sellerId).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The seller store could not be loaded.", { cause: error });
  return data ? text(data.id) : null;
}

async function loadLedger(client: DbClient, sellerId: string, store: string, from?: string, to?: string): Promise<Ledger> {
  let query = client.from("orders").select("id,reference,customer,subtotal_minor,total_minor,seller_status,status,created_at").eq("store_id", store);
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(10000);
  if (error) throw new BackendError("service_unavailable", "Seller order insights could not be loaded.", { cause: error });
  const orders = (data ?? []) as Row[];
  if (orders.length >= 10000) throw new BackendError("service_unavailable", "The order ledger is too large to aggregate safely.");
  const ids = orders.map((row) => text(row.id)).filter(Boolean);
  const [itemRows, paymentRows, eventRows] = await Promise.all([
    ids.length ? rows(client.from("order_items").select("order_id,product_id,product_name,quantity,line_total_minor").in("order_id", ids).limit(10000)) : Promise.resolve([]),
    ids.length ? rows(client.from("seller_order_payments").select("order_id,amount_minor").eq("seller_id", sellerId).in("order_id", ids).limit(10000)) : Promise.resolve([]),
    ids.length ? rows(client.from("order_events").select("order_id,type,at").in("order_id", ids).limit(10000)) : Promise.resolve([]),
  ]);
  if (itemRows.length >= 10000 || paymentRows.length >= 10000 || eventRows.length >= 10000) throw new BackendError("service_unavailable", "The order detail ledger is too large to aggregate safely.");
  return { orders, items: itemRows, payments: paymentRows, events: eventRows };
}

function orderMinor(order: Row): number {
  return amount(order.total_minor ?? order.subtotal_minor, "Order total");
}

function summarize(ledger: Ledger) {
  const requestedByOrder = new Map<string, number>();
  let requestedMinor = 0;
  for (const order of ledger.orders) {
    const id = text(order.id);
    const value = orderMinor(order);
    requestedByOrder.set(id, value);
    requestedMinor += value;
  }
  const reportedByOrder = new Map<string, number>();
  let reportedMinor = 0;
  for (const payment of ledger.payments) {
    const id = text(payment.order_id);
    const value = amount(payment.amount_minor, "Seller-reported payment");
    reportedByOrder.set(id, (reportedByOrder.get(id) ?? 0) + value);
    reportedMinor += value;
  }
  let outstandingMinor = 0;
  for (const [id, requested] of requestedByOrder) outstandingMinor += Math.max(0, requested - (reportedByOrder.get(id) ?? 0));
  return {
    orderRequests: ledger.orders.length,
    requestedOrderValue: requestedMinor / 100,
    sellerRecordedPayments: reportedMinor / 100,
    outstandingBalance: outstandingMinor / 100,
  };
}

function statusDistribution(ledger: Ledger): Array<{ label: string; value: number }> {
  const counts = new Map<string, number>();
  for (const order of ledger.orders) {
    const status = STATUS_ORDER.includes(text(order.seller_status) as typeof STATUS_ORDER[number]) ? text(order.seller_status) : text(order.status, "new");
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value]) => ({ label, value }));
}

function funnel(ledger: Ledger): Array<{ label: string; value: number }> {
  const counts = new Map<string, number>();
  for (const event of ledger.events) {
    const type = text(event.type);
    if (EVENT_ORDER.includes(type as typeof EVENT_ORDER[number])) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return EVENT_ORDER.filter((type) => counts.has(type)).map((type) => ({ label: type, value: counts.get(type) ?? 0 }));
}

function bestProducts(ledger: Ledger): SellerAnalytics["bestProducts"] {
  const products = new Map<string, { id: string; name: string; orderIds: Set<string>; requestedMinor: number }>();
  for (const item of ledger.items) {
    const id = text(item.product_id);
    if (!id) continue;
    const current = products.get(id) ?? { id, name: text(item.product_name, "Product"), orderIds: new Set<string>(), requestedMinor: 0 };
    current.name = current.name === "Product" ? text(item.product_name, current.name) : current.name;
    current.orderIds.add(text(item.order_id));
    current.requestedMinor += amount(item.line_total_minor, "Order item total");
    products.set(id, current);
  }
  return [...products.values()].map((product) => ({ id: product.id, name: product.name, imageUrl: null, orderCount: product.orderIds.size, requestedValue: product.requestedMinor / 100 })).sort((a, b) => b.requestedValue - a.requestedValue).slice(0, 5);
}

function dayKey(value: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dayLabel(key: string): string {
  return new Date(`${key}T00:00:00.000Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
}

function trends(ledger: Ledger, from: Date, to: Date, timezone: string): SellerMetricSeries[] {
  const keys: string[] = [];
  for (let cursor = new Date(from); cursor <= to && keys.length < 100; cursor = new Date(cursor.getTime() + 86400000)) {
    const key = dayKey(cursor, timezone);
    if (!keys.includes(key)) keys.push(key);
  }
  const requests = new Map<string, number>();
  const values = new Map<string, number>();
  for (const order of ledger.orders) {
    const key = dayKey(new Date(text(order.created_at)), timezone);
    if (!keys.includes(key)) continue;
    requests.set(key, (requests.get(key) ?? 0) + 1);
    values.set(key, (values.get(key) ?? 0) + orderMinor(order));
  }
  const points = (valuesByDay: Map<string, number>, divisor = 1) => keys.map((key) => ({ label: dayLabel(key), value: (valuesByDay.get(key) ?? 0) / divisor }));
  return [
    { id: "order-requests", label: "Order requests", unit: "count", points: points(requests) },
    { id: "requested-order-value", label: "Requested order value", unit: "INR", points: points(values, 100) },
  ];
}

function period(input: string | null) {
  const value = input ?? "30d";
  if (value !== "7d" && value !== "30d" && value !== "90d") throw new BackendError("invalid_request", "Choose a supported report period.");
  const days = value === "7d" ? 7 : value === "30d" ? 30 : 90;
  const to = new Date();
  return { days, from: new Date(to.getTime() - days * 86400000), to };
}

export async function getSellerAnalytics(searchParams: URLSearchParams, view: "overview" | "sales" | "products"): Promise<SellerAnalytics> {
  const { client, sellerId } = await context();
  const store = await storeId(client, sellerId);
  const selectedPeriod = period(searchParams.get("period"));
  const timezone = searchParams.get("timezone") ?? "Asia/Kolkata";
  if (timezone !== "Asia/Kolkata" && timezone !== "UTC") throw new BackendError("invalid_request", "Choose a supported report timezone.");
  const metric = searchParams.get("metric");
  const metrics = new Set(["orderRequests", "requestedOrderValue", "sellerReportedPayments", "outstandingBalance", "visitors", "sessions", "events", "conversionRate"]);
  if (metric && !metrics.has(metric)) throw new BackendError("invalid_request", "Choose a supported report metric.");
  if (!store) return { period: { from: selectedPeriod.from.toISOString(), to: selectedPeriod.to.toISOString(), timezone }, metrics: {}, trends: [], funnel: [], statusDistribution: [], bestProducts: [], weekdayActivity: [] };
  const ledger = await loadLedger(client, sellerId, store, selectedPeriod.from.toISOString(), selectedPeriod.to.toISOString());
  return {
    period: { from: selectedPeriod.from.toISOString(), to: selectedPeriod.to.toISOString(), timezone },
    metrics: summarize(ledger), trends: trends(ledger, selectedPeriod.from, selectedPeriod.to, timezone),
    funnel: funnel(ledger), statusDistribution: statusDistribution(ledger), bestProducts: view === "overview" || view === "products" ? bestProducts(ledger) : [], weekdayActivity: [],
  };
}

export async function getSellerOverview(): Promise<SellerOverview> {
  const { client, sellerId } = await context();
  const store = await storeId(client, sellerId);
  if (!store) return { kpis: { orderRequests: 0, requestedOrderValue: 0, sellerReportedPayments: 0, outstandingBalance: 0 }, trends: [], funnel: [], statusDistribution: [], recentOrders: [], products: [], activity: [] };
  const ledger = await loadLedger(client, sellerId, store);
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 86400000);
  const [recent, products] = await Promise.all([
    listSellerOrders(client, sellerId, 1, 5, "", ""),
    listSellerProducts(new URLSearchParams("page=1&pageSize=4")),
  ]);
  const references = new Map(ledger.orders.map((order) => [text(order.id), text(order.reference)]));
  const activity = [...ledger.events].sort((a, b) => Date.parse(text(b.at)) - Date.parse(text(a.at))).slice(0, 8).map((event) => ({
    id: text(event.order_id) + ":" + text(event.type) + ":" + text(event.at), label: text(event.type), detail: references.get(text(event.order_id)) ?? "Order event", createdAt: text(event.at),
  }));
  const summary = summarize(ledger);
  return {
    kpis: { orderRequests: summary.orderRequests, requestedOrderValue: summary.requestedOrderValue, sellerReportedPayments: summary.sellerRecordedPayments, outstandingBalance: summary.outstandingBalance },
    trends: trends(ledger, from, now, "UTC"), funnel: funnel(ledger), statusDistribution: statusDistribution(ledger),
    recentOrders: recent.items, products: products.items, activity,
  };
}
