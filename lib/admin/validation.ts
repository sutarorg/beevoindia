import type {
  AdminAccessResult,
  AdminAuditEvent,
  AdminList,
  AdminLifecycleInput,
  AdminLoginInput,
  AdminOverview,
  AdminSession,
  AdminSubscriptionInterventionInput,
} from "./contracts";
import { isValidEmail } from "@/lib/auth/validation";
import { isSafeInternalNext, safeInternalNext } from "@/lib/auth/safe-next";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isAdminAuthUserId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function text(value: unknown, max = 500): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= max ? value : null;
}

function nullableText(value: unknown, max = 500): string | null | undefined {
  if (value === null) return null;
  return text(value, max) ?? undefined;
}

function dateText(value: unknown): string | null {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : null;
}

function minor(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function nullableMinor(value: unknown): number | null | undefined {
  if (value === null) return null;
  return minor(value) ?? undefined;
}

export function parseAdminSession(value: unknown): AdminSession | null {
  if (!isRecord(value) || !isRecord(value.admin)) return null;
  const admin = value.admin;
  const authUserId = text(admin.authUserId, 80);
  const email = text(admin.email, 320);
  const displayName = nullableText(admin.displayName, 160);
  if (!authUserId || !isAdminAuthUserId(authUserId) || !email || !isValidEmail(email) || displayName === undefined) return null;
  if (admin.role !== "super_admin" || admin.enabled !== true || value.environmentSource !== "server") return null;
  if (value.environment !== "production" && value.environment !== "staging") return null;
  const sessionFreshness = dateText(value.sessionFreshness);
  if (!sessionFreshness) return null;
  return {
    admin: { authUserId, email, displayName, role: "super_admin", enabled: true },
    environment: value.environment,
    environmentSource: "server",
    sessionFreshness,
  };
}

export function parseAdminAccessResult(value: unknown): AdminAccessResult | null {
  if (!isRecord(value) || typeof value.status !== "string") return null;
  if (value.status === "allowed") {
    const session = parseAdminSession(value.data);
    return session ? { status: "allowed", data: session } : null;
  }
  const statuses = new Set(["unauthenticated", "unverified", "not_registered", "disabled", "configuration_error", "registry_unavailable", "service_unavailable"]);
  if (!statuses.has(value.status)) return null;
  return { status: value.status as Exclude<AdminAccessResult["status"], "allowed"> };
}

export function parseAdminAuditEvent(value: unknown): AdminAuditEvent | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 160);
  const actorAuthUserId = text(value.actorAuthUserId, 80);
  const actorEmail = text(value.actorEmail, 320);
  const action = text(value.action, 160);
  const targetType = text(value.targetType, 80);
  const targetId = text(value.targetId, 160);
  const targetLabel = text(value.targetLabel, 240);
  const reason = text(value.reason, 1000);
  const occurredAt = dateText(value.occurredAt);
  const beforeSummary = nullableText(value.beforeSummary, 2000);
  const afterSummary = nullableText(value.afterSummary, 2000);
  const correlationId = nullableText(value.correlationId, 160);
  if (!id || !actorAuthUserId || !isAdminAuthUserId(actorAuthUserId) || !actorEmail || !isValidEmail(actorEmail) || !action || !targetType || !targetId || !targetLabel || !reason || !occurredAt || beforeSummary === undefined || afterSummary === undefined || correlationId === undefined) return null;
  return { id, actorAuthUserId, actorEmail, action, targetType, targetId, targetLabel, reason, occurredAt, beforeSummary, afterSummary, correlationId };
}

export function parseAdminRecord(value: unknown): Record<string, unknown> | null {
  if (!isRecord(value) || !text(value.id, 160)) return null;
  return value;
}

export function parseAdminList<T>(value: unknown, parseItem: (item: unknown) => T | null = (item) => parseAdminRecord(item) as T | null): AdminList<T> | null {
  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination)) return null;
  const page = minor(value.pagination.page);
  const pageSize = minor(value.pagination.pageSize);
  const total = minor(value.pagination.total);
  const totalPages = minor(value.pagination.totalPages);
  const freshness = dateText(value.freshness);
  // An empty result set is valid when the server reports zero pages. It must
  // remain an empty state rather than being misclassified as a bad response.
  if (!page || !pageSize || total === null || totalPages === null || !freshness || page < 1 || pageSize < 1 || totalPages < 0) return null;
  const items = value.items.map(parseItem);
  if (items.some((item) => item === null)) return null;
  return { items: items as T[], pagination: { page, pageSize, total, totalPages }, freshness };
}

function parseRecentRecords(value: unknown): AdminOverview["recentSignups"] | null {
  if (!Array.isArray(value)) return null;
  const records = value.map((item) => {
    if (!isRecord(item)) return null;
    const id = text(item.id, 160);
    const label = text(item.label, 240);
    const detail = text(item.detail, 500);
    const status = text(item.status, 80);
    const createdAt = dateText(item.createdAt);
    return id && label && detail && status && createdAt ? { id, label, detail, status, createdAt } : null;
  });
  return records.some((item) => item === null) ? null : records as AdminOverview["recentSignups"];
}

function parseNullableNumberMap(value: unknown, keys: string[]): Record<string, number | null> | null {
  if (!isRecord(value)) return null;
  const result: Record<string, number | null> = {};
  for (const key of keys) {
    const parsed = nullableMinor(value[key]);
    if (parsed === undefined) return null;
    result[key] = parsed;
  }
  return result;
}

export function parseAdminOverview(value: unknown): AdminOverview | null {
  if (!isRecord(value) || !isRecord(value.period) || !isRecord(value.metrics) || !isRecord(value.platformSubscriptionPayments) || !isRecord(value.sellerReportedOrderPayments) || !isRecord(value.operationalAlerts) || !Array.isArray(value.unavailable)) return null;
  const freshness = dateText(value.freshness);
  const from = value.period.from === null ? null : dateText(value.period.from);
  const to = value.period.to === null ? null : dateText(value.period.to);
  const timezone = text(value.period.timezone, 80);
  if (!freshness || value.period.from !== null && !from || value.period.to !== null && !to || !timezone || value.unavailable.some((item) => typeof item !== "string" || item.length > 120 || /[\u0000-\u001f\u007f]/.test(item))) return null;
  const metricKeys = ["platformAccounts", "sellerAccounts", "stores", "publishedStores", "products", "activeSubscriptions", "expiredSubscriptions", "operationalAlerts"];
  const metrics = parseNullableNumberMap(value.metrics, metricKeys);
  const alertKeys = ["failedWebhooks", "failedEmails", "failedJobs", "reconciliationRequired"];
  const alerts = parseNullableNumberMap(value.operationalAlerts, alertKeys);
  const verifiedTotalMinor = nullableMinor(value.platformSubscriptionPayments.verifiedTotalMinor);
  const pendingTotalMinor = nullableMinor(value.platformSubscriptionPayments.pendingTotalMinor);
  const sellerTotalMinor = nullableMinor(value.sellerReportedOrderPayments.totalMinor);
  if (!metrics || !alerts || verifiedTotalMinor === undefined || pendingTotalMinor === undefined || sellerTotalMinor === undefined || value.platformSubscriptionPayments.currency !== "INR" || value.sellerReportedOrderPayments.currency !== "INR" || value.sellerReportedOrderPayments.verification !== "seller_reported") return null;
  const recentSignups = parseRecentRecords(value.recentSignups);
  const recentStores = parseRecentRecords(value.recentStores);
  const recentSubscriptionEvents = parseRecentRecords(value.recentSubscriptionEvents);
  if (!Array.isArray(value.recentAdminActions)) return null;
  const recentAdminActions = value.recentAdminActions.map(parseAdminAuditEvent);
  if (!recentSignups || !recentStores || !recentSubscriptionEvents || recentAdminActions.some((item) => item === null)) return null;
  return {
    period: { from, to, timezone },
    freshness,
    metrics: metrics as unknown as AdminOverview["metrics"],
    platformSubscriptionPayments: { verifiedTotalMinor, pendingTotalMinor, currency: "INR" },
    sellerReportedOrderPayments: { totalMinor: sellerTotalMinor, currency: "INR", verification: "seller_reported" },
    operationalAlerts: alerts as unknown as AdminOverview["operationalAlerts"],
    recentSignups,
    recentStores,
    recentSubscriptionEvents,
    recentAdminActions: recentAdminActions as AdminAuditEvent[],
    unavailable: value.unavailable as string[],
  };
}

export function validateAdminLogin(input: AdminLoginInput) {
  const errors: Record<string, string> = {};
  if (!isValidEmail(input.email)) errors.email = "Enter a valid email address.";
  if (!input.password) errors.password = "Enter your password.";
  return errors;
}

export function validateAdminReason(reason: string) {
  const trimmed = reason.trim();
  if (trimmed.length < 10) return "Explain the operational reason in at least 10 characters.";
  if (trimmed.length > 1000) return "Keep the reason below 1,000 characters.";
  return null;
}

export function validateAdminConfirmation(confirmation: boolean, targetLabel: string) {
  return confirmation ? null : `Confirm the intervention for ${targetLabel}.`;
}

export function validateLifecycleInput(input: Omit<AdminLifecycleInput, "confirmation"> & { confirmation: boolean }) {
  const errors: Record<string, string> = {};
  if (!["active", "suspended", "archived"].includes(input.desiredState)) errors.desiredState = "Choose a valid lifecycle state.";
  const reason = validateAdminReason(input.reason);
  if (reason) errors.reason = reason;
  const confirmation = validateAdminConfirmation(input.confirmation, input.desiredState);
  if (confirmation) errors.confirmation = confirmation;
  if (!dateText(input.expectedUpdatedAt)) errors.expectedUpdatedAt = "The current record state could not be verified.";
  return errors;
}

export function validateSubscriptionInterventionInput(input: Omit<AdminSubscriptionInterventionInput, "confirmation"> & { confirmation: boolean }) {
  const errors: Record<string, string> = {};
  if (!["extend", "manual_grant"].includes(input.action)) errors.action = "Choose a valid intervention.";
  if (!dateText(input.newEndsAt)) errors.newEndsAt = "Choose a valid new end date.";
  const reason = validateAdminReason(input.reason);
  if (reason) errors.reason = reason;
  if (!input.confirmation) errors.confirmation = "Confirm that this is an audited access intervention, not a payment confirmation.";
  if (!dateText(input.expectedUpdatedAt)) errors.expectedUpdatedAt = "The current subscription state could not be verified.";
  return errors;
}

/** The server owns the final destination; this only prevents an unsafe browser fallback. */
export function safeAdminDestination(value: unknown, origin: string): string | null {
  if (typeof value !== "string" || !isSafeInternalNext(value, origin)) return null;
  const destination = safeInternalNext(value, "/admin", origin);
  try {
    const url = new URL(destination, origin);
    return url.pathname === "/admin" || url.pathname === "/admin/" ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
