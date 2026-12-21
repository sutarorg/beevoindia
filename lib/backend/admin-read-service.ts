import type {
  AdminContact,
  AdminEmailOutboxItem,
  AdminJobRun,
  AdminOverview,
  AdminList,
  AdminPlatformPayment,
  AdminRegistryEntry,
  AdminSellerListItem,
  AdminSellerReportedPayment,
  AdminSubscriptionListItem,
  AdminSubscriptionOrder,
  AdminWebhookEvent,
} from "@/lib/admin/contracts";
import {
  parseAdminContact,
  parseAdminEmailOutboxItem,
  parseAdminJob,
  parseAdminPlatformPayment,
  parseAdminRegistryEntry,
  parseAdminSeller,
  parseAdminSellerReportedPayment,
  parseAdminSubscription,
  parseAdminSubscriptionOrder,
  parseAdminWebhook,
} from "@/lib/admin/parsers";
import { parseAdminAuditEvent, parseAdminOverview } from "@/lib/admin/validation";
import type { AdminAuditEvent } from "@/lib/admin/contracts";
import { BackendError } from "./errors";
import {
  boolean,
  freshPage,
  number,
  nullableText,
  pageFrom,
  requireAdminContext,
  safeSearch,
  summary,
  text,
  type AdminContext,
  type Row,
} from "./admin-service";

async function rows(query: PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> {
  const { data, error } = await Promise.resolve(query);
  if (error) throw new BackendError("service_unavailable", "Admin records could not be loaded.", { cause: error });
  return data ?? [];
}

async function one(query: PromiseLike<{ data: Row | null; error: unknown }>): Promise<Row | null> {
  const { data, error } = await Promise.resolve(query);
  if (error) throw new BackendError("service_unavailable", "Admin records could not be loaded.", { cause: error });
  return data;
}

function parsed<T>(value: unknown, parser: (input: unknown) => T | null): T {
  const result = parser(value);
  if (!result) throw new BackendError("service_unavailable", "An admin record could not be safely mapped.");
  return result;
}

function allowed(value: string | null, values: readonly string[]): string {
  if (!value) return "";
  if (!values.includes(value)) throw new BackendError("invalid_request", "Invalid admin filter.");
  return value;
}

function mapContact(row: Row): AdminContact {
  return parsed({
    id: text(row.id), name: text(row.name), email: text(row.email), subject: text(row.subject), message: text(row.message),
    status: text(row.status), emailDelivery: text(row.email_delivery), createdAt: text(row.created_at), updatedAt: text(row.updated_at),
  }, parseAdminContact);
}

function mapOutbox(row: Row): AdminEmailOutboxItem {
  return parsed({
    id: text(row.id), recipient: text(row.recipient), status: text(row.status), attempts: number(row.attempts),
    nextRetryAt: row.next_retry_at === null ? null : text(row.next_retry_at), lastSafeError: nullableText(row.last_safe_error),
    acceptedAt: row.accepted_at === null ? null : text(row.accepted_at), updatedAt: text(row.updated_at),
  }, parseAdminEmailOutboxItem);
}

function mapJob(row: Row): AdminJobRun {
  return parsed({
    id: text(row.id), name: text(row.name), startedAt: text(row.started_at), endedAt: row.ended_at === null ? null : text(row.ended_at),
    status: text(row.status), result: nullableText(row.result), sanitizedError: nullableText(row.sanitized_error),
    retrySafe: boolean(row.retry_safe), updatedAt: text(row.updated_at),
  }, parseAdminJob);
}

function mapWebhook(row: Row): AdminWebhookEvent {
  return parsed({
    id: text(row.id), eventName: text(row.event_name), receivedAt: text(row.received_at), processedAt: row.processed_at === null ? null : text(row.processed_at),
    result: text(row.result), reconciliationStatus: text(row.reconciliation_status), sanitizedFailure: nullableText(row.sanitized_failure),
  }, parseAdminWebhook);
}

function mapRegistry(row: Row): AdminRegistryEntry {
  return parsed({
    id: text(row.id), authUserId: text(row.auth_user_id), email: text(row.email), displayName: row.display_name === null ? null : text(row.display_name),
    role: text(row.role), enabled: boolean(row.enabled), createdAt: text(row.created_at), updatedAt: text(row.updated_at),
  }, parseAdminRegistryEntry);
}

export function mapAdminAudit(row: Row): AdminAuditEvent {
  return parsed({
    id: text(row.id), actorAuthUserId: text(row.actor_auth_user_id), actorEmail: text(row.actor_email), action: text(row.action),
    targetType: text(row.target_type), targetId: text(row.target_id), targetLabel: text(row.target_label), reason: text(row.reason),
    occurredAt: text(row.occurred_at), beforeSummary: summary(row.before_summary), afterSummary: summary(row.after_summary), correlationId: nullableText(row.correlation_id),
  }, parseAdminAuditEvent);
}

function mapPlatformPayment(row: Row, providerPaymentIdValue?: string | null): AdminPlatformPayment {
  const providerPaymentId = nullableText(row.provider_payment_id) ?? providerPaymentIdValue ?? null;
  return parsed({
    id: text(row.id), provider: "razorpay", ...(providerPaymentId ? { providerPaymentId } : {}), amountMinor: number(row.amount_minor), currency: text(row.currency),
    status: text(row.status), receivedAt: text(row.received_at), processedAt: row.processed_at === null ? null : text(row.processed_at),
    reconciliationStatus: text(row.reconciliation_status),
  }, parseAdminPlatformPayment);
}

async function optionalCount(
  load: () => PromiseLike<{ count: number | null; error: unknown }>,
  label: string,
  unavailable: string[],
): Promise<number | null> {
  try {
    const { count, error } = await Promise.resolve(load());
    if (error) {
      unavailable.push(label);
      return null;
    }
    return count ?? null;
  } catch {
    unavailable.push(label);
    return null;
  }
}

async function optionalRows(
  load: () => PromiseLike<{ data: Row[] | null; error: unknown }>,
  label: string,
  unavailable: string[],
): Promise<Row[] | null> {
  try {
    return await rows(load());
  } catch {
    unavailable.push(label);
    return null;
  }
}

function paymentTotal(rows: Row[] | null, statuses?: readonly string[]): number | null {
  if (!rows) return null;
  let total = 0;
  for (const row of rows) {
    if (statuses && !statuses.includes(text(row.status))) continue;
    const amount = row.amount_minor;
    if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0) return null;
    total += amount;
    if (!Number.isSafeInteger(total)) return null;
  }
  return total;
}

function recentRecord(row: Row, label: string, detail: string, status: string, createdAt: string): AdminOverview["recentSignups"][number] {
  return { id: text(row.id), label, detail, status, createdAt };
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const { client } = await requireAdminContext();
  const unavailable: string[] = [];
  const count = (load: () => PromiseLike<{ count: number | null; error: unknown }>, label: string) => optionalCount(load, label, unavailable);
  const [platformAccounts, sellerAccounts, stores, publishedStores, products, activeSubscriptions, expiredSubscriptions, failedWebhooks, failedEmails, failedJobs, reconciliationWebhooks, reconciliationOrders, reconciliationSubscriptions, reconciliationReceipts] = await Promise.all([
    count(() => client.from("sellers").select("id", { count: "exact", head: true }), "platform accounts"),
    count(() => client.from("sellers").select("id", { count: "exact", head: true }).not("terms_accepted_at", "is", null), "seller accounts"),
    count(() => client.from("stores").select("id", { count: "exact", head: true }), "stores"),
    count(() => client.from("stores").select("id", { count: "exact", head: true }).eq("publication_status", "published"), "published stores"),
    count(() => client.from("products").select("id", { count: "exact", head: true }), "products"),
    count(() => client.from("seller_subscriptions").select("id", { count: "exact", head: true }).in("status", ["active", "manual_grant"]), "active subscriptions"),
    count(() => client.from("seller_subscriptions").select("id", { count: "exact", head: true }).eq("status", "expired"), "expired subscriptions"),
    count(() => client.from("webhook_events").select("id", { count: "exact", head: true }).eq("result", "rejected"), "failed webhooks"),
    count(() => client.from("email_outbox").select("id", { count: "exact", head: true }).eq("status", "failed"), "failed emails"),
    count(() => client.from("job_runs").select("id", { count: "exact", head: true }).eq("status", "failed"), "failed jobs"),
    count(() => client.from("webhook_events").select("id", { count: "exact", head: true }).eq("reconciliation_status", "required"), "webhook reconciliation"),
    count(() => client.from("platform_subscription_orders").select("id", { count: "exact", head: true }).eq("status", "reconciliation"), "platform order reconciliation"),
    count(() => client.from("seller_subscriptions").select("id", { count: "exact", head: true }).eq("status", "reconciliation"), "subscription reconciliation"),
    count(() => client.from("platform_payment_receipts").select("id", { count: "exact", head: true }).eq("reconciliation_status", "required"), "receipt reconciliation"),
  ]);
  const reconciliationParts = [reconciliationWebhooks, reconciliationOrders, reconciliationSubscriptions, reconciliationReceipts];
  const reconciliationRequired = reconciliationParts.every((value): value is number => value !== null) ? reconciliationParts.reduce((sum, value) => sum + value, 0) : null;
  const alertParts = [failedWebhooks, failedEmails, failedJobs, reconciliationRequired];
  const operationalAlerts = alertParts.every((value): value is number => value !== null) ? alertParts.reduce((sum, value) => sum + value, 0) : null;

  const [receiptRows, sellerPaymentRows, signupRows, storeRows, subscriptionRows, auditRows] = await Promise.all([
    optionalRows(() => client.from("platform_payment_receipts").select("amount_minor,status").limit(10000), "platform payment totals", unavailable),
    optionalRows(() => client.from("seller_order_payments").select("amount_minor").limit(10000), "seller-reported order totals", unavailable),
    optionalRows(() => client.from("sellers").select("id,name,email,lifecycle_status,created_at").order("created_at", { ascending: false }).limit(5), "recent signups", unavailable),
    optionalRows(() => client.from("stores").select("id,display_name,slug,publication_status,created_at").order("created_at", { ascending: false }).limit(5), "recent stores", unavailable),
    optionalRows(() => client.from("seller_subscriptions").select("id,plan_id,status,access_source,updated_at").order("updated_at", { ascending: false }).limit(5), "recent subscription events", unavailable),
    optionalRows(() => client.from("admin_audit_events").select("*").order("occurred_at", { ascending: false }).limit(5), "recent admin actions", unavailable),
  ]);
  if (receiptRows && receiptRows.length >= 10000 || sellerPaymentRows && sellerPaymentRows.length >= 10000) unavailable.push("payment totals are truncated");
  const verifiedTotalMinor = receiptRows && receiptRows.length < 10000 ? paymentTotal(receiptRows, ["verified"]) : null;
  const pendingTotalMinor = receiptRows && receiptRows.length < 10000 ? paymentTotal(receiptRows, ["pending"]) : null;
  const sellerTotalMinor = sellerPaymentRows && sellerPaymentRows.length < 10000 ? paymentTotal(sellerPaymentRows) : null;
  if (receiptRows && (verifiedTotalMinor === null || pendingTotalMinor === null)) unavailable.push("platform payment totals");
  if (sellerPaymentRows && sellerTotalMinor === null) unavailable.push("seller-reported order totals");

  const recentSignups = (signupRows ?? []).map((row) => recentRecord(row, text(row.name) || text(row.email), text(row.email), text(row.lifecycle_status), text(row.created_at)));
  const recentStores = (storeRows ?? []).map((row) => recentRecord(row, text(row.display_name), text(row.slug), text(row.publication_status), text(row.created_at)));
  const recentSubscriptionEvents = (subscriptionRows ?? []).map((row) => recentRecord(row, text(row.plan_id), text(row.access_source), text(row.status), text(row.updated_at)));
  let recentAdminActions: AdminAuditEvent[] = [];
  try {
    recentAdminActions = (auditRows ?? []).map(mapAdminAudit);
  } catch {
    unavailable.push("recent admin actions");
  }
  const overview: AdminOverview = {
    period: { from: null, to: null, timezone: "UTC" }, freshness: new Date().toISOString(),
    metrics: { platformAccounts, sellerAccounts, stores, publishedStores, products, activeSubscriptions, expiredSubscriptions, operationalAlerts },
    platformSubscriptionPayments: { verifiedTotalMinor, pendingTotalMinor, currency: "INR" },
    sellerReportedOrderPayments: { totalMinor: sellerTotalMinor, currency: "INR", verification: "seller_reported" },
    operationalAlerts: { failedWebhooks, failedEmails, failedJobs, reconciliationRequired },
    recentSignups, recentStores, recentSubscriptionEvents, recentAdminActions,
    unavailable: [...new Set(unavailable)],
  };
  return parsed(overview, parseAdminOverview);
}

export async function listAdminContacts(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const status = allowed(searchParams.get("status"), ["new", "in_progress", "resolved", "closed"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("contact_messages").select("*", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (search) query = query.or(`name.ilike.*${search}*,email.ilike.*${search}*,subject.ilike.*${search}*`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Contacts could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapContact(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminEmailOutbox(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const status = allowed(searchParams.get("status"), ["queued", "processing", "accepted", "failed"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("email_outbox").select("*", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (search) query = query.ilike("recipient", `%${search}%`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Email diagnostics could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapOutbox(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminJobs(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const status = allowed(searchParams.get("status"), ["queued", "running", "succeeded", "failed", "cancelled"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("job_runs").select("*", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (search) query = query.or(`name.ilike.*${search}*,id.ilike.*${search}*`);
  const { data, error, count } = await query.order("started_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Job diagnostics could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapJob(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminWebhooks(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const status = allowed(searchParams.get("status"), ["received", "processed", "rejected", "duplicate"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("webhook_events").select("*", { count: "exact" });
  if (status) query = query.eq("result", status);
  if (search) query = query.or(`event_name.ilike.*${search}*,id.ilike.*${search}*`);
  const { data, error, count } = await query.order("received_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Webhook diagnostics could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapWebhook(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminRegistry(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("admin_users").select("*", { count: "exact" });
  if (search) query = query.or(`email.ilike.*${search}*,display_name.ilike.*${search}*`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "The admin registry could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapRegistry(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminAudit(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("admin_audit_events").select("*", { count: "exact" });
  if (search) query = query.or(`action.ilike.*${search}*,target_type.ilike.*${search}*,target_label.ilike.*${search}*`);
  const { data, error, count } = await query.order("occurred_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Audit events could not be loaded.", { cause: error });
  return freshPage((data ?? []).map((row) => mapAdminAudit(row as Row)), page, pageSize, count ?? 0);
}

export async function listAdminPlatformPayments(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const status = allowed(searchParams.get("status"), ["pending", "verified", "failed", "reconciliation"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("platform_payment_receipts").select("*", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (search) query = query.or(`id.ilike.*${search}*,provider_payment_id.ilike.*${search}*`);
  const { data, error, count } = await query.order("received_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Platform receipts could not be loaded.", { cause: error });
  const receiptRows = (data ?? []) as Row[];
  const orderIds = [...new Set(receiptRows.map((row) => text(row.subscription_order_id)).filter(Boolean))];
  const orderRows = orderIds.length ? await rows(client.from("platform_subscription_orders").select("id,provider_payment_id").in("id", orderIds)) : [];
  const orders = new Map(orderRows.map((row) => [text(row.id), row]));
  return freshPage(receiptRows.map((row) => mapPlatformPayment(row, nullableText(orders.get(text(row.subscription_order_id))?.provider_payment_id))), page, pageSize, count ?? 0);
}

function mapSubscriptionOrder(row: Row, store: Row): AdminSubscriptionOrder {
  return parsed({
    id: text(row.id), sellerId: text(row.seller_id), storeSlug: text(store.slug), planId: text(row.plan_id), status: text(row.status),
    providerOrderId: nullableText(row.provider_order_id), providerPaymentId: nullableText(row.provider_payment_id),
    amountMinor: number(row.amount_minor), currency: text(row.currency), createdAt: text(row.created_at), updatedAt: text(row.updated_at),
  }, parseAdminSubscriptionOrder);
}

export async function listAdminSubscriptionOrders(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const { page, pageSize, from, to } = pageFrom(searchParams);
  const requestedStatus = searchParams.get("status");
  const status = requestedStatus === "unresolved" ? "unresolved" : allowed(requestedStatus, ["pending", "verified", "failed", "expired", "reconciliation"]);
  const search = safeSearch(searchParams.get("search"));
  let query = client.from("platform_subscription_orders").select("*", { count: "exact" });
  if (status === "unresolved") query = query.in("status", ["pending", "reconciliation"]);
  else if (status) query = query.eq("status", status);
  if (search) query = query.or(`id.ilike.*${search}*,provider_order_id.ilike.*${search}*,provider_payment_id.ilike.*${search}*`);
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Subscription orders could not be loaded.", { cause: error });
  const orderRows = (data ?? []) as Row[];
  const sellerIds = [...new Set(orderRows.map((row) => text(row.seller_id)).filter(Boolean))];
  const storeRows = sellerIds.length ? await rows(client.from("stores").select("id,seller_id,slug").in("seller_id", sellerIds)) : [];
  const stores = new Map(storeRows.map((row) => [text(row.seller_id), row]));
  const items = orderRows.map((row) => {
    const store = stores.get(text(row.seller_id));
    if (!store) throw new BackendError("reconciliation_required", "A subscription order is missing its seller store.");
    return mapSubscriptionOrder(row, store);
  });
  return freshPage(items, page, pageSize, count ?? items.length);
}

export async function getAdminSubscriptionOrder(context: AdminContext, orderId: string): Promise<AdminSubscriptionOrder> {
  const row = await one(context.client.from("platform_subscription_orders").select("*").eq("id", orderId).maybeSingle());
  if (!row) throw new BackendError("not_found", "Subscription order not found.");
  const store = await one(context.client.from("stores").select("id,seller_id,slug").eq("seller_id", text(row.seller_id)).maybeSingle());
  if (!store) throw new BackendError("reconciliation_required", "The subscription order is missing its seller store.");
  return mapSubscriptionOrder(row, store);
}

function paginateItems<T>(items: T[], searchParams: URLSearchParams): AdminList<T> {
  const { page, pageSize } = pageFrom(searchParams);
  const from = (page - 1) * pageSize;
  return freshPage(items.slice(from, from + pageSize), page, pageSize, items.length);
}

export async function listAdminSellerReportedPayments(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const paymentRows = await rows(client.from("seller_order_payments").select("*").order("recorded_at", { ascending: false }).limit(10000));
  if (paymentRows.length >= 10000) throw new BackendError("service_unavailable", "The seller-reported ledger is too large to aggregate safely.");
  const orderIds = [...new Set(paymentRows.map((row) => text(row.order_id)).filter(Boolean))];
  const orderRows = orderIds.length ? await rows(client.from("orders").select("id, reference, store_id, currency").in("id", orderIds)) : [];
  const storeIds = [...new Set(orderRows.map((row) => text(row.store_id)).filter(Boolean))];
  const storeRows = storeIds.length ? await rows(client.from("stores").select("id, slug").in("id", storeIds)) : [];
  const orders = new Map(orderRows.map((row) => [text(row.id), row]));
  const stores = new Map(storeRows.map((row) => [text(row.id), row]));
  const search = safeSearch(searchParams.get("search")).toLowerCase();
  const items: AdminSellerReportedPayment[] = [];
  for (const row of paymentRows) {
    const order = orders.get(text(row.order_id));
    const store = order ? stores.get(text(order.store_id)) : undefined;
    if (!order || !store || order.currency !== "INR") throw new BackendError("reconciliation_required", "A seller-reported ledger row is missing its order, store, or INR currency.");
    const item = parsed({
      id: text(row.id), storeSlug: text(store.slug), orderReference: text(order.reference), amountMinor: number(row.amount_minor), currency: "INR",
      method: text(row.method), recordedAt: text(row.recorded_at), verification: "seller_reported",
    }, parseAdminSellerReportedPayment);
    if (!search || `${item.storeSlug} ${item.orderReference} ${item.method}`.toLowerCase().includes(search)) items.push(item);
  }
  return paginateItems(items, searchParams);
}

function subscriptionPaymentState(order: Row | undefined): AdminSubscriptionListItem["paymentState"] {
  const status = nullableText(order?.status);
  if (status === "verified") return "verified";
  if (status === "failed") return "failed";
  if (status === "reconciliation") return "reconciliation";
  if (status) return "pending";
  return "not_applicable";
}

export async function listAdminSubscriptions(searchParams: URLSearchParams) {
  const { client } = await requireAdminContext();
  const subscriptionRows = await rows(client.from("seller_subscriptions").select("*").order("updated_at", { ascending: false }).limit(10000));
  if (subscriptionRows.length >= 10000) throw new BackendError("service_unavailable", "The subscription registry is too large to aggregate safely.");
  const sellerIds = [...new Set(subscriptionRows.map((row) => text(row.seller_id)).filter(Boolean))];
  const [storeRows, orderRows] = await Promise.all([
    sellerIds.length ? rows(client.from("stores").select("id, seller_id, slug").in("seller_id", sellerIds)) : Promise.resolve([]),
    sellerIds.length ? rows(client.from("platform_subscription_orders").select("seller_id, provider_payment_id, status, created_at").in("seller_id", sellerIds).order("created_at", { ascending: false })) : Promise.resolve([]),
  ]);
  const stores = new Map(storeRows.map((row) => [text(row.seller_id), row]));
  const orders = new Map<string, Row>();
  for (const row of orderRows) {
    const sellerId = text(row.seller_id);
    if (sellerId && !orders.has(sellerId)) orders.set(sellerId, row);
  }
  const statusFilter = allowed(searchParams.get("status"), ["none", "pending", "active", "expired", "manual_grant", "failed", "reconciliation"]);
  const search = safeSearch(searchParams.get("search")).toLowerCase();
  const items: AdminSubscriptionListItem[] = [];
  for (const row of subscriptionRows) {
    const store = stores.get(text(row.seller_id));
    if (!store) throw new BackendError("reconciliation_required", "A subscription is missing its store; reconciliation is required.");
    const order = orders.get(text(row.seller_id));
    const providerPaymentId = nullableText(order?.provider_payment_id);
    const providerStatus = nullableText(order?.status);
    const item = parsed({
      id: text(row.id), sellerId: text(row.seller_id), storeSlug: text(store.slug), planId: text(row.plan_id), status: text(row.status),
      startsAt: row.starts_at === null ? null : text(row.starts_at), endsAt: row.ends_at === null ? null : text(row.ends_at),
      paymentState: subscriptionPaymentState(order), accessSource: text(row.access_source),
      ...(providerPaymentId ? { providerPaymentId } : {}), ...(providerStatus ? { providerStatus } : {}), updatedAt: text(row.updated_at),
    }, parseAdminSubscription);
    if ((!statusFilter || item.status === statusFilter) && (!search || `${item.storeSlug} ${item.id} ${item.sellerId}`.toLowerCase().includes(search))) items.push(item);
  }
  return paginateItems(items, searchParams);
}

function mapSellerRecord(seller: Row, store: Row | null, subscription: Row | null): AdminSellerListItem {
  const issues: string[] = [];
  if (!boolean(seller.email_verified)) issues.push("Email verification is not confirmed in the seller record.");
  if (text(seller.lifecycle_status) !== "active") issues.push(`Seller lifecycle is ${text(seller.lifecycle_status)}.`);
  if (!store) issues.push("No store has been created; onboarding is incomplete.");
  else if (text(store.lifecycle_status) !== "active") issues.push(`Store lifecycle is ${text(store.lifecycle_status)}.`);
  if (subscription && text(subscription.status) === "reconciliation") issues.push("Subscription reconciliation is required.");
  return parsed({
    id: text(seller.id), sellerName: text(seller.name) || text(seller.email), sellerEmail: text(seller.email), emailVerified: boolean(seller.email_verified),
    lifecycleStatus: text(seller.lifecycle_status),
    store: store ? { id: text(store.id), slug: text(store.slug), displayName: text(store.display_name), lifecycleStatus: text(store.lifecycle_status), publicationStatus: text(store.publication_status) } : null,
    subscription: subscription ? { planId: nullableText(subscription.plan_id), status: text(subscription.status), expiresAt: subscription.ends_at === null ? null : text(subscription.ends_at), accessSource: text(subscription.access_source) } : { planId: null, status: "none", expiresAt: null, accessSource: "none" },
    issues, createdAt: text(seller.created_at), updatedAt: text(seller.updated_at),
  }, parseAdminSeller);
}

export async function listAdminSellers(searchParams: URLSearchParams): Promise<AdminList<AdminSellerListItem>> {
  const { client } = await requireAdminContext();
  const sellerRows = await rows(client.from("sellers").select("*").order("created_at", { ascending: false }).limit(10000));
  if (sellerRows.length >= 10000) throw new BackendError("service_unavailable", "The seller registry is too large to aggregate safely.");
  const sellerIds = [...new Set(sellerRows.map((row) => text(row.id)).filter(Boolean))];
  const [storeRows, subscriptionRows] = await Promise.all([
    sellerIds.length ? rows(client.from("stores").select("*").in("seller_id", sellerIds)) : Promise.resolve([]),
    sellerIds.length ? rows(client.from("seller_subscriptions").select("*").in("seller_id", sellerIds)) : Promise.resolve([]),
  ]);
  const stores = new Map(storeRows.map((row) => [text(row.seller_id), row]));
  const subscriptions = new Map(subscriptionRows.map((row) => [text(row.seller_id), row]));
  const lifecycleStatus = allowed(searchParams.get("lifecycleStatus"), ["active", "suspended", "archived"]);
  const publicationStatus = allowed(searchParams.get("publicationStatus"), ["draft", "published", "archived"]);
  const search = safeSearch(searchParams.get("search")).toLowerCase();
  const items = sellerRows.map((seller) => mapSellerRecord(seller, stores.get(text(seller.id)) ?? null, subscriptions.get(text(seller.id)) ?? null)).filter((item) => {
    if (lifecycleStatus && item.lifecycleStatus !== lifecycleStatus) return false;
    if (publicationStatus && item.store?.publicationStatus !== publicationStatus) return false;
    if (!search) return true;
    return `${item.sellerName} ${item.sellerEmail} ${item.store?.slug ?? ""} ${item.store?.displayName ?? ""}`.toLowerCase().includes(search);
  });
  return paginateItems(items, searchParams);
}

export async function getAdminSeller(context: AdminContext, sellerId: string): Promise<AdminSellerListItem> {
  const seller = await one(context.client.from("sellers").select("*").eq("id", sellerId).maybeSingle());
  if (!seller) throw new BackendError("not_found", "Seller not found.");
  const [store, subscription] = await Promise.all([
    one(context.client.from("stores").select("*").eq("seller_id", sellerId).maybeSingle()),
    one(context.client.from("seller_subscriptions").select("*").eq("seller_id", sellerId).maybeSingle()),
  ]);
  return mapSellerRecord(seller, store, subscription);
}

export async function getAdminSubscription(context: AdminContext, subscriptionId: string): Promise<AdminSubscriptionListItem> {
  const row = await one(context.client.from("seller_subscriptions").select("*").eq("id", subscriptionId).maybeSingle());
  if (!row) throw new BackendError("not_found", "Subscription not found.");
  const sellerId = text(row.seller_id);
  const [store, order] = await Promise.all([
    one(context.client.from("stores").select("id, seller_id, slug").eq("seller_id", sellerId).maybeSingle()),
    one(context.client.from("platform_subscription_orders").select("seller_id, provider_payment_id, status").eq("seller_id", sellerId).order("created_at", { ascending: false }).limit(1).maybeSingle()),
  ]);
  if (!store) throw new BackendError("reconciliation_required", "A subscription is missing its store; reconciliation is required.");
  const providerPaymentId = nullableText(order?.provider_payment_id);
  const providerStatus = nullableText(order?.status);
  return parsed({
    id: text(row.id), sellerId, storeSlug: text(store.slug), planId: text(row.plan_id), status: text(row.status),
    startsAt: row.starts_at === null ? null : text(row.starts_at), endsAt: row.ends_at === null ? null : text(row.ends_at),
    paymentState: subscriptionPaymentState(order ?? undefined), accessSource: text(row.access_source),
    ...(providerPaymentId ? { providerPaymentId } : {}), ...(providerStatus ? { providerStatus } : {}), updatedAt: text(row.updated_at),
  }, parseAdminSubscription);
}

export async function getAdminJob(context: AdminContext, jobId: string): Promise<AdminJobRun> {
  const row = await one(context.client.from("job_runs").select("*").eq("id", jobId).maybeSingle());
  if (!row) throw new BackendError("not_found", "Job not found.");
  return mapJob(row);
}

export async function getAdminAuditByCorrelation(context: AdminContext, correlationId: string): Promise<AdminAuditEvent> {
  if (!/^[A-Za-z0-9._:-]{1,160}$/.test(correlationId)) throw new BackendError("invalid_request", "Invalid audit correlation id.");
  const row = await one(context.client.from("admin_audit_events").select("*").eq("correlation_id", correlationId).maybeSingle());
  if (!row) throw new BackendError("reconciliation_required", "The audit entry could not be confirmed.");
  return mapAdminAudit(row);
}
