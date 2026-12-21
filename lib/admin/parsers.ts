import type {
  AdminContact,
  AdminEmailOutboxItem,
  AdminJobRetryResult,
  AdminJobRun,
  AdminLifecycleResult,
  AdminPlatformPayment,
  AdminRegistryEntry,
  AdminSellerListItem,
  AdminSellerReportedPayment,
  AdminSubscriptionInterventionResult,
  AdminSubscriptionListItem,
  AdminSubscriptionOrder,
  AdminSubscriptionOrderReconcileResult,
  AdminWebhookEvent,
} from "./contracts";
import { isAdminAuthUserId, isRecord, parseAdminAuditEvent, parseAdminList } from "./validation";
import { isValidEmail } from "@/lib/auth/validation";
import type { PlanId } from "@/lib/site";

function text(value: unknown, max = 500): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= max ? value : null;
}

function date(value: unknown): string | null {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : null;
}

function nullableDate(value: unknown): string | null | undefined {
  if (value === null) return null;
  return date(value) ?? undefined;
}

function optionalText(value: unknown, max = 500): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  return text(value, max) ?? null;
}

function nullableText(value: unknown, max = 500): string | null | undefined {
  if (value === null) return null;
  return text(value, max) ?? undefined;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function booleanValue(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function plan(value: unknown): PlanId | null {
  return value === "month" || value === "quarter" || value === "year" ? value : null;
}

function oneOf<T extends string>(value: unknown, values: readonly T[]): T | null {
  return typeof value === "string" && values.includes(value as T) ? value as T : null;
}

export function parseAdminSeller(value: unknown): AdminSellerListItem | null {
  if (!isRecord(value) || !isRecord(value.subscription) || value.store !== null && !isRecord(value.store)) return null;
  const id = text(value.id, 160);
  const sellerName = text(value.sellerName, 240);
  const sellerEmail = text(value.sellerEmail, 320);
  const emailVerified = booleanValue(value.emailVerified);
  const lifecycleStatus = oneOf(value.lifecycleStatus, ["active", "suspended", "archived"] as const);
  const store = value.store === null ? null : value.store as Record<string, unknown>;
  const storeId = store ? text(store.id, 160) : null;
  const slug = store ? text(store.slug, 120) : null;
  const displayName = store ? text(store.displayName, 240) : null;
  const storeLifecycle = store ? oneOf(store.lifecycleStatus, ["active", "suspended", "archived"] as const) : null;
  const publicationStatus = store ? oneOf(store.publicationStatus, ["draft", "published", "archived"] as const) : null;
  const planId = value.subscription.planId === null ? null : plan(value.subscription.planId);
  const subscriptionStatus = oneOf(value.subscription.status, ["none", "pending", "active", "expired", "manual_grant", "failed", "reconciliation"] as const);
  const expiresAt = nullableDate(value.subscription.expiresAt);
  const accessSource = oneOf(value.subscription.accessSource, ["none", "razorpay_verified", "manual_admin_grant"] as const);
  const createdAt = date(value.createdAt);
  const updatedAt = date(value.updatedAt);
  const invalidStore = store !== null && (!storeId || !slug || !displayName || !storeLifecycle || !publicationStatus);
  if (!id || !sellerName || !sellerEmail || !isValidEmail(sellerEmail) || emailVerified === null || !lifecycleStatus || invalidStore || value.subscription.planId !== null && !planId || !subscriptionStatus || expiresAt === undefined || !accessSource || !createdAt || !updatedAt || !Array.isArray(value.issues) || value.issues.some((issue) => typeof issue !== "string" || issue.length > 500)) return null;
  return {
    id, sellerName, sellerEmail, emailVerified, lifecycleStatus,
    store: store && storeId && slug && displayName && storeLifecycle && publicationStatus ? { id: storeId, slug, displayName, lifecycleStatus: storeLifecycle, publicationStatus } : null,
    subscription: { planId, status: subscriptionStatus, expiresAt, accessSource },
    issues: value.issues as string[], createdAt, updatedAt,
  };
}

export function parseAdminSubscription(value: unknown): AdminSubscriptionListItem | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const sellerId = text(value.sellerId, 160);
  const storeSlug = text(value.storeSlug, 120);
  const planId = plan(value.planId);
  const status = oneOf(value.status, ["none", "pending", "active", "expired", "manual_grant", "failed", "reconciliation"] as const);
  const startsAt = nullableDate(value.startsAt);
  const endsAt = nullableDate(value.endsAt);
  const paymentState = oneOf(value.paymentState, ["verified", "pending", "failed", "not_applicable", "reconciliation"] as const);
  const accessSource = oneOf(value.accessSource, ["none", "razorpay_verified", "manual_admin_grant"] as const);
  const updatedAt = date(value.updatedAt);
  const providerPaymentId = optionalText(value.providerPaymentId, 160);
  const providerStatus = optionalText(value.providerStatus, 80);
  if (!id || !sellerId || !storeSlug || !planId || !status || startsAt === undefined || endsAt === undefined || !paymentState || !accessSource || !updatedAt || providerPaymentId === null || providerStatus === null) return null;
  return { id, sellerId, storeSlug, planId, status, startsAt, endsAt, paymentState, accessSource, ...(providerPaymentId ? { providerPaymentId } : {}), ...(providerStatus ? { providerStatus } : {}), updatedAt };
}

export function parseAdminPlatformPayment(value: unknown): AdminPlatformPayment | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const providerPaymentId = optionalText(value.providerPaymentId, 160);
  const amountMinor = numberValue(value.amountMinor);
  const status = oneOf(value.status, ["pending", "verified", "failed", "reconciliation"] as const);
  const receivedAt = date(value.receivedAt);
  const processedAt = nullableDate(value.processedAt);
  const reconciliationStatus = oneOf(value.reconciliationStatus, ["not_required", "pending", "required", "complete"] as const);
  if (!id || value.provider !== "razorpay" || providerPaymentId === null || amountMinor === null || value.currency !== "INR" || !status || !receivedAt || processedAt === undefined || !reconciliationStatus) return null;
  return { id, provider: "razorpay", ...(providerPaymentId ? { providerPaymentId } : {}), amountMinor, currency: "INR", status, receivedAt, processedAt, reconciliationStatus };
}

export function parseAdminSubscriptionOrder(value: unknown): AdminSubscriptionOrder | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const sellerId = text(value.sellerId, 160);
  const storeSlug = text(value.storeSlug, 120);
  const planId = plan(value.planId);
  const status = oneOf(value.status, ["pending", "verified", "failed", "expired", "reconciliation"] as const);
  const providerOrderId = optionalText(value.providerOrderId, 160);
  const providerPaymentId = optionalText(value.providerPaymentId, 160);
  const amountMinor = numberValue(value.amountMinor);
  const createdAt = date(value.createdAt);
  const updatedAt = date(value.updatedAt);
  if (!id || !sellerId || !storeSlug || !planId || !status || providerOrderId === null || providerPaymentId === null || amountMinor === null || amountMinor <= 0 || value.currency !== "INR" || !createdAt || !updatedAt) return null;
  return { id, sellerId, storeSlug, planId, status, providerOrderId: providerOrderId ?? null, providerPaymentId: providerPaymentId ?? null, amountMinor, currency: "INR", createdAt, updatedAt };
}

export function parseAdminSubscriptionOrderReconcileResult(value: unknown): AdminSubscriptionOrderReconcileResult | null {
  if (!isRecord(value)) return null;
  const order = parseAdminSubscriptionOrder(value.order);
  const audit = parseAdminAuditEvent(value.audit);
  return order && audit ? { order, audit } : null;
}

export function parseAdminSellerReportedPayment(value: unknown): AdminSellerReportedPayment | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const storeSlug = text(value.storeSlug, 120);
  const orderReference = text(value.orderReference, 160);
  const amountMinor = numberValue(value.amountMinor);
  const method = text(value.method, 80);
  const recordedAt = date(value.recordedAt);
  if (!id || !storeSlug || !orderReference || amountMinor === null || value.currency !== "INR" || !method || !recordedAt || value.verification !== "seller_reported") return null;
  return { id, storeSlug, orderReference, amountMinor, currency: "INR", method, recordedAt, verification: "seller_reported" };
}

export function parseAdminContact(value: unknown): AdminContact | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const name = text(value.name, 240);
  const email = text(value.email, 320);
  const subject = text(value.subject, 240);
  const message = text(value.message, 5000);
  const status = oneOf(value.status, ["new", "in_progress", "resolved", "closed"] as const);
  const emailDelivery = oneOf(value.emailDelivery, ["not_queued", "queued", "processing", "accepted", "failed", "not_applicable"] as const);
  const createdAt = date(value.createdAt);
  const updatedAt = date(value.updatedAt);
  if (!id || !name || !email || !isValidEmail(email) || !subject || !message || !status || !emailDelivery || !createdAt || !updatedAt) return null;
  return { id, name, email, subject, message, status, emailDelivery, createdAt, updatedAt };
}

export function parseAdminEmailOutboxItem(value: unknown): AdminEmailOutboxItem | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const recipient = text(value.recipient, 320);
  const status = oneOf(value.status, ["queued", "processing", "accepted", "failed"] as const);
  const attempts = numberValue(value.attempts);
  const nextRetryAt = nullableDate(value.nextRetryAt);
  const lastSafeError = nullableText(value.lastSafeError, 1000);
  const acceptedAt = nullableDate(value.acceptedAt);
  const updatedAt = date(value.updatedAt);
  if (!id || !recipient || !status || attempts === null || nextRetryAt === undefined || lastSafeError === undefined || acceptedAt === undefined || !updatedAt) return null;
  return { id, recipient, status, attempts, nextRetryAt, lastSafeError, acceptedAt, updatedAt };
}

export function parseAdminJob(value: unknown): AdminJobRun | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const name = text(value.name, 240);
  const startedAt = date(value.startedAt);
  const endedAt = nullableDate(value.endedAt);
  const status = oneOf(value.status, ["queued", "running", "succeeded", "failed", "cancelled"] as const);
  const result = nullableText(value.result, 1000);
  const sanitizedError = nullableText(value.sanitizedError, 1000);
  const retrySafe = booleanValue(value.retrySafe);
  const updatedAt = date(value.updatedAt);
  if (!id || !name || !startedAt || endedAt === undefined || !status || result === undefined || sanitizedError === undefined || retrySafe === null || !updatedAt) return null;
  return { id, name, startedAt, endedAt, status, result, sanitizedError, retrySafe, updatedAt };
}

export function parseAdminWebhook(value: unknown): AdminWebhookEvent | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const eventName = text(value.eventName, 160);
  const receivedAt = date(value.receivedAt);
  const processedAt = nullableDate(value.processedAt);
  const result = oneOf(value.result, ["received", "processed", "rejected", "duplicate"] as const);
  const reconciliationStatus = oneOf(value.reconciliationStatus, ["not_required", "pending", "required", "complete"] as const);
  const sanitizedFailure = nullableText(value.sanitizedFailure, 1000);
  if (!id || !eventName || !receivedAt || processedAt === undefined || !result || !reconciliationStatus || sanitizedFailure === undefined) return null;
  return { id, eventName, receivedAt, processedAt, result, reconciliationStatus, sanitizedFailure };
}

export function parseAdminRegistryEntry(value: unknown): AdminRegistryEntry | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const authUserId = text(value.authUserId, 80);
  const email = text(value.email, 320);
  const displayName = nullableText(value.displayName, 160);
  const enabled = booleanValue(value.enabled);
  const createdAt = date(value.createdAt);
  const updatedAt = date(value.updatedAt);
  if (!id || !authUserId || !isAdminAuthUserId(authUserId) || !email || !isValidEmail(email) || displayName === undefined || value.role !== "super_admin" || enabled === null || !createdAt || !updatedAt) return null;
  return { id, authUserId, email, displayName, role: "super_admin", enabled, createdAt, updatedAt };
}

export function parseAdminLifecycleResult(value: unknown): AdminLifecycleResult | null {
  if (!isRecord(value)) return null;
  const seller = parseAdminSeller(value.seller);
  const audit = parseAdminAuditEvent(value.audit);
  return seller && audit ? { seller, audit } : null;
}

export function parseAdminSubscriptionInterventionResult(value: unknown): AdminSubscriptionInterventionResult | null {
  if (!isRecord(value)) return null;
  const subscription = parseAdminSubscription(value.subscription);
  const audit = parseAdminAuditEvent(value.audit);
  return subscription && audit ? { subscription, audit } : null;
}

export function parseAdminJobRetryResult(value: unknown): AdminJobRetryResult | null {
  if (!isRecord(value)) return null;
  const job = parseAdminJob(value.job);
  const audit = parseAdminAuditEvent(value.audit);
  return job && audit ? { job, audit } : null;
}

export { parseAdminList };
