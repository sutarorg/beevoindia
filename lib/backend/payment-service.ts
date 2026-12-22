import type { SubscriptionOrder } from "@/lib/auth/contracts";
import type { PlanId } from "@/lib/site";
import { isPlanId, serverPlan } from "./plans";
import { BackendError } from "./errors";
import { RazorpayGateway, paymentState, type ProviderPayment } from "./razorpay";
import { createAdminClient, createUserClient, requireVerifiedSeller, type DbClient } from "./supabase";
import { payloadHash } from "./crypto";
import { idempotencyKey as parseIdempotencyKey, uuid } from "./validation";
import type { NextRequest } from "next/server";

function planId(value: unknown): PlanId {
  if (!isPlanId(value)) throw new BackendError("invalid_request", "Choose one fixed subscription term.");
  return value;
}

function providerOrderId(value: unknown): string {
  if (typeof value !== "string" || !/^order_[A-Za-z0-9_-]+$/.test(value)) throw new BackendError("invalid_request", "Invalid subscription order id.");
  return value;
}

async function sellerContext() {
  const client = await createUserClient();
  const context = await requireVerifiedSeller(client);
  const { data: store, error } = await client.from("stores").select("id").eq("seller_id", context.seller.id).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The seller setup could not be checked.", { cause: error });
  if (!store) throw new BackendError("conflict", "Complete and accept the store setup before payment.");
  return { ...context, client };
}

function checkoutOrder(orderId: string, planId: PlanId, key: string): SubscriptionOrder {
  const plan = serverPlan(planId)!;
  return {
    orderId,
    checkout: { key, amount: plan.amountMinor, currency: "INR", orderId, description: plan.description },
  };
}

export async function createSubscriptionOrder(request: NextRequest) {
  const { seller, client } = await sellerContext();
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const selectedPlan = planId(body?.planId);
  const keyHeader = request.headers.get("idempotency-key");
  const key = keyHeader === null ? null : parseIdempotencyKey(keyHeader);
  const requestHash = payloadHash({ planId: selectedPlan });
  // Fail before creating an intent if the server-only update client is not
  // available. The user-session RPC owns the initial insert; this client only
  // confirms the provider id after the external call.
  const admin = createAdminClient();
  const { data, error } = await client.rpc("beevo_begin_subscription_order", {
    p_seller_id: seller.id,
    p_plan_id: selectedPlan,
    p_idempotency_key: key,
    p_request_hash: requestHash,
  });
  if (error) throw new BackendError("service_unavailable", "The subscription order could not be claimed. No provider order was created.", { cause: error });
  const result = data && typeof data === "object" && !Array.isArray(data) ? data as {
    ok?: boolean; error?: string; order?: Record<string, unknown>; replayed?: boolean; created?: boolean;
  } : null;
  if (!result) throw new BackendError("service_unavailable", "The subscription order claim returned an incomplete result.");
  if (result.ok !== true) {
    const code = result.error === "conflict" ? "conflict" : result.error === "not_found" ? "not_found" : result.error === "reconciliation_required" ? "reconciliation_required" : "invalid_request";
    const message = code === "conflict" ? "This idempotency key was used with different details." : code === "not_found" ? "The seller account could not be found." : code === "reconciliation_required" ? "An earlier subscription order needs review. Do not create another order or payment until its status is clear." : "The subscription order request is not valid.";
    throw new BackendError(code, message);
  }
  const intent = result.order;
  if (!intent || intent.plan_id !== selectedPlan) throw new BackendError("reconciliation_required", "The subscription order claim did not match the selected plan.");
  const intentId = uuid(intent.id, "Subscription intent id");
  const gateway = new RazorpayGateway();
  if (result.replayed === true) {
    if (intent.status !== "pending" || intent.provider_payment_id) throw new BackendError("reconciliation_required", "The original subscription order already has payment activity or is not ready for Checkout.");
    let replayProviderId: string;
    try { replayProviderId = providerOrderId(intent.provider_order_id); } catch (error) {
      throw new BackendError("reconciliation_required", "The durable provider order id is invalid. No Checkout was opened.", { cause: error });
    }
    const replayOrder = await gateway.fetchOrder(replayProviderId);
    const replayNotes = replayOrder.notes;
    if (replayOrder.id !== replayProviderId || Number(replayOrder.amount) !== serverPlan(selectedPlan)!.amountMinor || replayOrder.currency !== "INR" || !["created", "attempted", "pending"].includes(replayOrder.status) || !replayNotes || replayNotes.beevo_intent_id !== intentId || replayNotes.beevo_seller_id !== seller.id || replayNotes.beevo_plan_id !== selectedPlan) {
      throw new BackendError("reconciliation_required", "The existing provider order is not in a safe Checkout state. No Checkout was opened.");
    }
    return checkoutOrder(replayProviderId, selectedPlan, gateway.publishableKey);
  }
  if (result.created !== true || intent.status !== "reconciliation" || intent.provider_order_id !== null) {
    throw new BackendError("reconciliation_required", "The subscription intent could not be confirmed safely. No Checkout was opened.");
  }

  let providerOrder;
  try {
    providerOrder = await gateway.createSubscriptionOrder(seller.id, selectedPlan, intentId);
  } catch (error) {
    // The intent remains reconciliation. An ambiguous network response must
    // never be retried by creating a second provider order.
    if (error instanceof BackendError && error.code === "reconciliation_required") throw error;
    throw new BackendError("reconciliation_required", "The subscription order creation could not be confirmed. No payment was confirmed; check with support before retrying.", { cause: error });
  }
  let confirmedProviderId: string;
  try { confirmedProviderId = providerOrderId(providerOrder.id); } catch (error) {
    throw new BackendError("reconciliation_required", "The provider returned an invalid order id. No Checkout was opened.", { cause: error });
  }
  if (Number(providerOrder.amount) !== serverPlan(selectedPlan)!.amountMinor || providerOrder.currency !== "INR" || providerOrder.status !== "created") {
    throw new BackendError("reconciliation_required", "The provider order did not match the fixed pre-payment state. No Checkout was opened.");
  }
  const providerNotes = providerOrder.notes;
  if (!providerNotes || providerNotes.beevo_intent_id !== intentId || providerNotes.beevo_seller_id !== seller.id || providerNotes.beevo_plan_id !== selectedPlan) {
    throw new BackendError("reconciliation_required", "The provider order is not linked to this seller intent. No Checkout was opened.");
  }
  const { data: updated, error: updateError } = await admin.from("platform_subscription_orders")
    .update({ provider_order_id: confirmedProviderId, status: "pending", updated_at: new Date().toISOString() })
    .eq("id", intentId).eq("seller_id", seller.id).eq("status", "reconciliation").is("provider_order_id", null)
    .select("provider_order_id,status").maybeSingle();
  if (updateError || !updated || updated.provider_order_id !== confirmedProviderId || updated.status !== "pending") {
    throw new BackendError("reconciliation_required", "The provider order could not be attached to the durable intent. Do not create another order; check with support.", { cause: updateError });
  }
  return checkoutOrder(confirmedProviderId, selectedPlan, gateway.publishableKey);
}

async function ownedOrder(client: DbClient, sellerId: string, orderId: string) {
  const { data, error } = await client.from("platform_subscription_orders").select("*").eq("seller_id", sellerId).eq("provider_order_id", orderId).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The subscription order could not be loaded.", { cause: error });
  if (!data) throw new BackendError("not_found", "Subscription order not found.");
  return data;
}

async function reconcile(client: DbClient, order: Record<string, unknown>, payment: ProviderPayment, signatureVerified: boolean, webhookEventId?: string) {
  const plan = serverPlan(order.plan_id as PlanId);
  if (!plan || payment.order_id !== order.provider_order_id || Number(payment.amount) !== plan.amountMinor || payment.currency !== "INR") {
    throw new BackendError("reconciliation_required", "The provider payment does not match the subscription order. No access was granted.");
  }
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("beevo_reconcile_subscription", {
    p_seller_id: order.seller_id,
    p_provider_order_id: order.provider_order_id,
    p_provider_payment_id: payment.id,
    p_amount_minor: plan.amountMinor,
    p_currency: "INR",
    p_payment_status: payment.status,
    p_signature_verified: signatureVerified,
    p_webhook_event_id: webhookEventId ?? null,
  });
  if (error) throw new BackendError("service_unavailable", "The payment could not be reconciled. No access was granted.", { cause: error });
  const result = data as { ok?: boolean; status?: string; error?: string; message?: string; subscription?: { ends_at?: string | null } } | null;
  if (!result?.ok) throw new BackendError(result?.error === "reconciliation_required" ? "reconciliation_required" : "service_unavailable", result?.message || "The payment could not be reconciled.");
  const state = paymentState(payment.status);
  const active = state === "verified" && Boolean(result.subscription?.ends_at && Date.parse(result.subscription.ends_at) > Date.now());
  return { status: state, entitlement: active ? "active" as const : "none" as const, orderId: order.provider_order_id as string };
}

export async function verifySubscriptionPayment(request: NextRequest) {
  const { seller, client } = await sellerContext();
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const paymentId = typeof body?.paymentId === "string" ? body.paymentId : "";
  const orderId = providerOrderId(body?.orderId);
  const signature = typeof body?.signature === "string" ? body.signature : "";
  if (!/^pay_[A-Za-z0-9_-]+$/.test(paymentId)) throw new BackendError("invalid_request", "Invalid payment id.");
  const order = await ownedOrder(client, seller.id, orderId);
  const gateway = new RazorpayGateway();
  if (!gateway.verifyCheckoutSignature(paymentId, orderId, signature)) throw new BackendError("payment_failed", "The payment signature could not be verified. No access was granted.");
  const payment = await gateway.fetchPayment(paymentId);
  const providerOrder = await gateway.fetchOrder(orderId);
  if (payment.id !== paymentId || providerOrder.id !== orderId) throw new BackendError("reconciliation_required", "The provider response ids do not match the requested order.");
  if (Number(providerOrder.amount) !== serverPlan(order.plan_id as PlanId)?.amountMinor || providerOrder.currency !== "INR") throw new BackendError("reconciliation_required", "The provider order does not match the fixed plan.");
  const notes = providerOrder.notes;
  if (!notes || notes.beevo_intent_id !== order.id || notes.beevo_seller_id !== seller.id || notes.beevo_plan_id !== order.plan_id) throw new BackendError("reconciliation_required", "The provider order is not linked to this seller intent.");
  if (providerOrder.status === "paid" && payment.status !== "captured" || payment.status === "captured" && providerOrder.status !== "paid") throw new BackendError("reconciliation_required", "The provider order and payment states are inconsistent.");
  return reconcile(client, order, payment, true);
}

export async function getSubscriptionPaymentStatus(request: NextRequest) {
  const { seller, client } = await sellerContext();
  const orderId = providerOrderId(request.nextUrl.searchParams.get("orderId"));
  const order = await ownedOrder(client, seller.id, orderId);
  const gateway = new RazorpayGateway();
  if (!order.provider_payment_id) {
    if (order.status === "failed" || order.status === "expired") return { status: "failed" as const, entitlement: "none" as const, orderId };
    if (order.status === "reconciliation") return { status: "reconciliation" as const, entitlement: "none" as const, orderId };
    const providerOrder = await gateway.fetchOrder(orderId);
    if (providerOrder.id !== orderId) throw new BackendError("reconciliation_required", "The provider order response id does not match the request.");
    if (providerOrder.status === "paid") {
      // A paid order still needs a concrete payment id before reconciliation.
      return { status: "reconciliation" as const, entitlement: "none" as const, orderId };
    }
    if (["failed", "expired", "cancelled"].includes(providerOrder.status)) return { status: "failed" as const, entitlement: "none" as const, orderId };
    if (!["created", "attempted", "pending"].includes(providerOrder.status)) return { status: "reconciliation" as const, entitlement: "none" as const, orderId };
    return { status: "pending" as const, entitlement: "none" as const, orderId };
  }
  const payment = await gateway.fetchPayment(order.provider_payment_id);
  if (payment.id !== order.provider_payment_id) throw new BackendError("reconciliation_required", "The provider payment response id does not match the durable order.");
  return reconcile(client, order, payment, true);
}

async function recordWebhookFailure(admin: DbClient, eventId: string, permanent: boolean) {
  const { error } = await admin.from("webhook_events").update({
    result: permanent ? "rejected" : "received",
    reconciliation_status: permanent ? "required" : "pending",
    sanitized_failure: permanent ? "Payment reconciliation requires review." : "Payment provider confirmation is temporarily unavailable.",
    processed_at: permanent ? new Date().toISOString() : null,
  }).eq("event_id", eventId);
  if (error) throw new BackendError("service_unavailable", "The webhook failure state could not be recorded.", { cause: error });
}

export function webhookEventIdentity(headerValue: unknown, bodyEventId: unknown): string {
  const eventId = typeof headerValue === "string" ? headerValue.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(eventId)) throw new BackendError("invalid_request", "Webhook event header is missing or invalid.");
  if (bodyEventId !== undefined && bodyEventId !== eventId) throw new BackendError("invalid_request", "Webhook event ids do not match.");
  return eventId;
}

export async function handleSubscriptionWebhook(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const gateway = new RazorpayGateway();
  if (!gateway.verifyWebhook(raw, signature)) throw new BackendError("unauthorized", "Webhook signature verification failed.");
  let event: { id?: string; event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string } } } };
  try { event = JSON.parse(raw); } catch { throw new BackendError("invalid_request", "Invalid webhook body."); }

  // Razorpay's event header is the durable deduplication identity. The body id,
  // when present, must agree; it is never allowed to choose a different key.
  const eventId = webhookEventIdentity(request.headers.get("x-razorpay-event-id"), event.id);
  const payment = event.payload?.payment?.entity;
  if (!payment?.id || !/^pay_[A-Za-z0-9_-]+$/.test(payment.id) || !payment.order_id || !/^order_[A-Za-z0-9_-]+$/.test(payment.order_id)) throw new BackendError("invalid_request", "Webhook event is incomplete.");
  const admin = createAdminClient();
  const eventHash = payloadHash(event);
  const eventName = typeof event.event === "string" ? event.event.slice(0, 160) : "unknown";

  // Insert first. The unique event_id constraint resolves concurrent deliveries;
  // a conflicting payload is rejected rather than silently deduplicated.
  const { error: insertError } = await admin.from("webhook_events").insert({
    provider: "razorpay",
    event_id: eventId,
    event_name: eventName,
    result: "received",
    reconciliation_status: "pending",
    payload_hash: eventHash,
  });
  if (insertError) {
    if (insertError.code !== "23505") throw new BackendError("service_unavailable", "The webhook could not be recorded.", { cause: insertError });
    const { data: existing, error: eventError } = await admin.from("webhook_events").select("id, result, payload_hash").eq("event_id", eventId).maybeSingle();
    if (eventError) throw new BackendError("service_unavailable", "The webhook could not be checked.", { cause: eventError });
    if (!existing || existing.payload_hash !== eventHash) throw new BackendError("invalid_request", "The webhook event id was reused with different details.");
    if (["processed", "rejected", "duplicate"].includes(existing.result)) return { received: true, duplicate: true };
    // A previously received event may be retried after a transient failure.
    // Payment reconciliation below remains provider-verified and idempotent.
  }
  try {
    // Fetch the payment from Razorpay; the webhook payload is not authoritative.
    const confirmed = await gateway.fetchPayment(payment.id);
    if (confirmed.id !== payment.id || confirmed.order_id !== payment.order_id) throw new BackendError("reconciliation_required", "The webhook payment and order do not match.");
    const { data: order, error: orderError } = await admin.from("platform_subscription_orders").select("*").eq("provider_order_id", confirmed.order_id).maybeSingle();
    if (orderError) throw new BackendError("service_unavailable", "The webhook order could not be reconciled.", { cause: orderError });
    if (!order) throw new BackendError("not_found", "Webhook order not found.");
    await reconcile(admin, order, confirmed, true, eventId);
    return { received: true, duplicate: false };
  } catch (error) {
    const permanent = error instanceof BackendError && ["invalid_request", "not_found", "reconciliation_required"].includes(error.code);
    await recordWebhookFailure(admin, eventId, permanent);
    throw error;
  }
}
