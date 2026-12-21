import type { AdminJobRetryResult, AdminLifecycleResult, AdminSubscriptionInterventionResult, AdminSubscriptionOrder, AdminSubscriptionOrderReconcileResult } from "@/lib/admin/contracts";
import { parseAdminJobRetryResult, parseAdminLifecycleResult, parseAdminSubscriptionInterventionResult, parseAdminSubscriptionOrderReconcileResult } from "@/lib/admin/parsers";
import { BackendError } from "./errors";
import {
  bodyRecord,
  newCorrelationId,
  requireAdminContext,
  text,
  type Row,
} from "./admin-service";
import {
  getAdminAuditByCorrelation,
  getAdminJob,
  getAdminSeller,
  getAdminSubscription,
  getAdminSubscriptionOrder,
} from "./admin-read-service";
import { idempotencyKey as parseIdempotencyKey, uuid } from "./validation";
import { createAdminClient } from "./supabase";
import { payloadHash } from "./crypto";
import { RazorpayGateway, type ProviderOrder, type ProviderPayment } from "./razorpay";
import { serverPlan } from "./plans";

function requiredText(value: unknown, label: string, min: number, max: number): string {
  const result = text(value).trim();
  if (result.length < min || result.length > max) throw new BackendError("invalid_request", `${label} is outside the allowed length.`);
  return result;
}

function timestamp(value: unknown, label: string): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new BackendError("invalid_request", `${label} must be a valid timestamp.`);
  return new Date(value).toISOString();
}

function rpcResult(data: unknown): Row {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new BackendError("service_unavailable", "The admin operation returned an incomplete result.");
  const result = data as Row;
  if (result.ok !== true) {
    const code = result.error === "conflict" ? "conflict" : result.error === "not_found" ? "not_found" : result.error === "reconciliation_required" ? "reconciliation_required" : "invalid_request";
    const message = code === "conflict" ? "The record changed or this idempotency key was already used with different details." : code === "not_found" ? "The requested admin record was not found." : code === "reconciliation_required" ? "The provider and durable records still need reconciliation. No access was granted by this response." : "The admin operation details are not valid.";
    throw new BackendError(code, message);
  }
  return result;
}

function auditCorrelation(result: Row, fallback: string): string {
  const audit = result.audit && typeof result.audit === "object" && !Array.isArray(result.audit) ? result.audit as Row : {};
  return text(audit.correlation_id) || text(audit.correlationId) || fallback;
}

function parsed<T>(value: unknown, parser: (input: unknown) => T | null): T {
  const result = parser(value);
  if (!result) throw new BackendError("service_unavailable", "The admin operation returned an unsafe confirmation.");
  return result;
}

export async function changeAdminSellerLifecycle(idValue: unknown, input: unknown, keyValue: unknown): Promise<AdminLifecycleResult> {
  const context = await requireAdminContext();
  const sellerId = uuid(idValue, "Seller id");
  const body = bodyRecord(input);
  const desiredState = requiredText(body.desiredState, "Lifecycle state", 1, 20);
  if (!["active", "suspended", "archived"].includes(desiredState)) throw new BackendError("invalid_request", "Choose a valid lifecycle state.");
  const reason = requiredText(body.reason, "Reason", 10, 1000);
  if (body.confirmation !== true) throw new BackendError("invalid_request", "Explicit confirmation is required.");
  const expectedUpdatedAt = timestamp(body.expectedUpdatedAt, "Expected updatedAt");
  const idempotencyKey = parseIdempotencyKey(keyValue);
  const correlationId = newCorrelationId();
  const { data, error } = await context.client.rpc("beevo_admin_seller_lifecycle", {
    p_seller_id: sellerId, p_desired_state: desiredState, p_reason: reason, p_confirmation: true,
    p_expected_updated_at: expectedUpdatedAt, p_correlation_id: correlationId, p_idempotency_key: idempotencyKey,
  });
  if (error) throw new BackendError("service_unavailable", "The lifecycle intervention could not be confirmed.", { cause: error });
  const result = rpcResult(data);
  const [seller, audit] = await Promise.all([
    getAdminSeller(context, sellerId),
    getAdminAuditByCorrelation(context, auditCorrelation(result, correlationId)),
  ]);
  return parsed({ seller, audit }, parseAdminLifecycleResult);
}

export async function interveneAdminSubscription(idValue: unknown, input: unknown, keyValue: unknown): Promise<AdminSubscriptionInterventionResult> {
  const context = await requireAdminContext();
  const subscriptionId = uuid(idValue, "Subscription id");
  const body = bodyRecord(input);
  const action = requiredText(body.action, "Intervention", 1, 30);
  if (action !== "extend" && action !== "manual_grant") throw new BackendError("invalid_request", "Choose a valid subscription intervention.");
  const newEndsAt = timestamp(body.newEndsAt, "New end date");
  const reason = requiredText(body.reason, "Reason", 10, 1000);
  if (body.confirmation !== true) throw new BackendError("invalid_request", "Explicit confirmation is required.");
  const expectedUpdatedAt = timestamp(body.expectedUpdatedAt, "Expected updatedAt");
  const idempotencyKey = parseIdempotencyKey(keyValue);
  const correlationId = newCorrelationId();
  const { data, error } = await context.client.rpc("beevo_admin_subscription_intervention", {
    p_subscription_id: subscriptionId, p_action: action, p_new_ends_at: newEndsAt, p_reason: reason, p_confirmation: true,
    p_expected_updated_at: expectedUpdatedAt, p_correlation_id: correlationId, p_idempotency_key: idempotencyKey,
  });
  if (error) throw new BackendError("service_unavailable", "The subscription intervention could not be confirmed.", { cause: error });
  const result = rpcResult(data);
  const [subscription, audit] = await Promise.all([
    getAdminSubscription(context, subscriptionId),
    getAdminAuditByCorrelation(context, auditCorrelation(result, correlationId)),
  ]);
  return parsed({ subscription, audit }, parseAdminSubscriptionInterventionResult);
}

export async function retryAdminJob(idValue: unknown, input: unknown, keyValue: unknown): Promise<AdminJobRetryResult> {
  const context = await requireAdminContext();
  const jobId = uuid(idValue, "Job id");
  const body = bodyRecord(input);
  if (body.expectedStatus !== "failed") throw new BackendError("invalid_request", "Only a failed job can be retried.");
  const expectedUpdatedAt = timestamp(body.expectedUpdatedAt, "Expected updatedAt");
  const reason = requiredText(body.reason, "Reason", 10, 1000);
  if (body.confirmation !== true) throw new BackendError("invalid_request", "Explicit confirmation is required.");
  const idempotencyKey = parseIdempotencyKey(keyValue);
  const correlationId = newCorrelationId();
  const { data, error } = await context.client.rpc("beevo_admin_job_retry", {
    p_job_id: jobId, p_expected_updated_at: expectedUpdatedAt, p_reason: reason, p_confirmation: true,
    p_correlation_id: correlationId, p_idempotency_key: idempotencyKey,
  });
  if (error) throw new BackendError("service_unavailable", "The job retry could not be confirmed.", { cause: error });
  const result = rpcResult(data);
  const [job, audit] = await Promise.all([
    getAdminJob(context, jobId),
    getAdminAuditByCorrelation(context, auditCorrelation(result, correlationId)),
  ]);
  return parsed({ job, audit }, parseAdminJobRetryResult);
}

const ADMIN_PROVIDER_ORDER_STATUSES = new Set(["created", "attempted", "pending", "paid", "failed", "expired", "cancelled"]);
const ADMIN_PROVIDER_PAYMENT_STATUSES = new Set(["captured", "authorized", "pending", "created", "failed"]);

function validateAdminProviderOrder(providerOrder: ProviderOrder, expected: AdminSubscriptionOrder, providerOrderId: string) {
  const plan = serverPlan(expected.planId);
  if (providerOrder.id !== providerOrderId || !plan || Number(providerOrder.amount) !== plan.amountMinor || providerOrder.currency !== "INR") {
    throw new BackendError("reconciliation_required", "The fetched provider order does not match the durable intent. No local change was made.");
  }
  const notes = providerOrder.notes;
  if (!notes || notes.beevo_seller_id !== expected.sellerId || notes.beevo_intent_id !== expected.id || notes.beevo_plan_id !== expected.planId) {
    throw new BackendError("reconciliation_required", "The provider order is not linked to this exact seller, intent, and plan. No local change was made.");
  }
  if (!ADMIN_PROVIDER_ORDER_STATUSES.has(providerOrder.status)) {
    throw new BackendError("reconciliation_required", "The provider order status requires manual review. No local change was made.");
  }
}

function validateAdminProviderPayment(payment: ProviderPayment, expected: AdminSubscriptionOrder, providerOrderId: string, paymentId: string) {
  const plan = serverPlan(expected.planId);
  if (payment.id !== paymentId || payment.order_id !== providerOrderId || !plan || Number(payment.amount) !== plan.amountMinor || payment.currency !== "INR" || !ADMIN_PROVIDER_PAYMENT_STATUSES.has(payment.status)) {
    throw new BackendError("reconciliation_required", "The fetched provider payment does not match the durable intent. No local change was made.");
  }
}

export async function reconcileAdminSubscriptionOrder(idValue: unknown, input: unknown, keyValue: unknown): Promise<AdminSubscriptionOrderReconcileResult> {
  const context = await requireAdminContext();
  const orderId = uuid(idValue, "Subscription order id");
  const body = bodyRecord(input);
  const providerOrderId = requiredText(body.providerOrderId, "Provider order id", 8, 160);
  if (!/^order_[A-Za-z0-9_-]+$/.test(providerOrderId)) throw new BackendError("invalid_request", "Enter a valid Razorpay order id.");
  const rawPaymentId = body.providerPaymentId;
  const providerPaymentId = rawPaymentId === undefined || rawPaymentId === null || rawPaymentId === "" ? null : requiredText(rawPaymentId, "Provider payment id", 8, 160);
  if (providerPaymentId && !/^pay_[A-Za-z0-9_-]+$/.test(providerPaymentId)) throw new BackendError("invalid_request", "Enter a valid Razorpay payment id.");
  const reason = requiredText(body.reason, "Reason", 10, 1000);
  if (body.confirmation !== true) throw new BackendError("invalid_request", "Explicit confirmation is required.");
  const expectedUpdatedAt = timestamp(body.expectedUpdatedAt, "Expected updatedAt");
  const idempotencyKey = parseIdempotencyKey(keyValue);
  const current = await getAdminSubscriptionOrder(context, orderId);
  const gateway = new RazorpayGateway();
  const providerOrder = await gateway.fetchOrder(providerOrderId);
  validateAdminProviderOrder(providerOrder, current, providerOrderId);

  let providerPayment: ProviderPayment | null = null;
  if (providerPaymentId) {
    providerPayment = await gateway.fetchPayment(providerPaymentId);
    validateAdminProviderPayment(providerPayment, current, providerOrderId, providerPaymentId);
    if (providerOrder.status === "paid" && providerPayment.status !== "captured" || providerPayment.status === "captured" && providerOrder.status !== "paid") {
      throw new BackendError("reconciliation_required", "The provider order and payment states are inconsistent. No local change was made.");
    }
    if (["failed", "expired", "cancelled"].includes(providerOrder.status) && providerPayment.status !== "failed") {
      throw new BackendError("reconciliation_required", "The provider order and payment states are inconsistent. No local change was made.");
    }
  }

  const correlationId = newCorrelationId();
  // Provider statuses are deliberately excluded: an unchanged admin retry can
  // replay its original receipt even if Razorpay advanced to a newer valid state.
  const requestHash = payloadHash({ orderId, providerOrderId, providerPaymentId, expectedUpdatedAt, reason });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("beevo_admin_reconcile_subscription_order", {
    p_admin_auth_user_id: context.session.admin.authUserId,
    p_order_id: orderId,
    p_provider_order_id: providerOrderId,
    p_provider_order_status: providerOrder.status,
    p_provider_payment_id: providerPaymentId,
    p_provider_payment_status: providerPayment?.status ?? null,
    p_expected_updated_at: expectedUpdatedAt,
    p_reason: reason,
    p_confirmation: true,
    p_correlation_id: correlationId,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
  });
  if (error) {
    const code = error.code === "22023" ? "reconciliation_required" : error.code === "42501" ? "forbidden" : error.code === "23505" ? "conflict" : "service_unavailable";
    throw new BackendError(code, code === "service_unavailable" ? "The admin reconciliation could not be confirmed; review the current record before retrying." : "The provider and durable records require reconciliation. No unverified access was granted.", { cause: error });
  }
  const result = rpcResult(data);
  const [order, audit] = await Promise.all([
    getAdminSubscriptionOrder(context, orderId),
    getAdminAuditByCorrelation(context, auditCorrelation(result, correlationId)),
  ]);
  return parsed({ order, audit }, parseAdminSubscriptionOrderReconcileResult);
}
