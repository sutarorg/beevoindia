import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { PATCH } from "../app/api/admin/[...path]/route";
import { ADMIN_SECTIONS } from "../lib/admin/sections";
import { parseAdminRegistryEntry, parseAdminSeller, parseAdminSubscription, parseAdminSubscriptionOrder, parseAdminSubscriptionOrderReconcileResult } from "../lib/admin/parsers";
import {
  parseAdminAccessResult,
  parseAdminAuditEvent,
  parseAdminList,
  parseAdminSession,
  safeAdminDestination,
  validateAdminConfirmation,
  validateAdminReason,
  validateLifecycleInput,
  validateSubscriptionInterventionInput,
} from "../lib/admin/validation";
import { adminApiUnavailable } from "../lib/api/admin-unavailable";

const testAuthId = "00000000-0000-4000-8000-000000000001";
const serverSession = {
  admin: { authUserId: testAuthId, email: "admin@example.com", displayName: null, role: "super_admin", enabled: true },
  environment: "staging",
  environmentSource: "server",
  sessionFreshness: "2026-12-20T00:00:00.000Z",
};

test("admin destinations allow only the protected admin route", () => {
  assert.equal(safeAdminDestination("/admin?section=sellers", "https://beevo.in"), "/admin?section=sellers");
  assert.equal(safeAdminDestination("https://beevo.in/admin?section=audit", "https://beevo.in"), "/admin?section=audit");
  for (const value of ["/admin/login", "/dashboard", "https://evil.example/admin", "//evil.example/admin", "javascript:alert(1)", "/\\evil.example"]) {
    assert.equal(safeAdminDestination(value, "https://beevo.in"), null, value);
  }
});

test("admin sessions require a verified server identity and exact enabled UUID registry shape", () => {
  assert.equal(parseAdminSession(serverSession)?.admin.authUserId, testAuthId);
  for (const value of [
    { ...serverSession, admin: { ...serverSession.admin, enabled: false } },
    { ...serverSession, admin: { ...serverSession.admin, role: "seller" } },
    { ...serverSession, admin: { ...serverSession.admin, authUserId: "not-a-uuid" } },
    { ...serverSession, environmentSource: "client" },
    { ...serverSession, environment: "development" },
  ]) assert.equal(parseAdminSession(value), null);
  const registry = { id: "registry-test", authUserId: testAuthId, email: "admin@example.com", displayName: null, role: "super_admin", enabled: true, createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z" };
  assert.equal(parseAdminRegistryEntry(registry)?.authUserId, testAuthId);
  assert.equal(parseAdminRegistryEntry({ ...registry, authUserId: "not-a-uuid" }), null);
  const audit = { id: "audit-test", actorAuthUserId: testAuthId, actorEmail: "admin@example.com", action: "seller.lifecycle", targetType: "seller", targetId: "seller-test", targetLabel: "Test seller", reason: "A documented operational reason", occurredAt: "2026-12-20T00:00:00.000Z", beforeSummary: null, afterSummary: null, correlationId: null };
  assert.equal(parseAdminAuditEvent(audit)?.actorAuthUserId, testAuthId);
  assert.equal(parseAdminAuditEvent({ ...audit, actorAuthUserId: "not-a-uuid" }), null);
});

test("admin access failures remain distinct and never become allowed", () => {
  for (const status of ["unauthenticated", "unverified", "not_registered", "disabled", "configuration_error", "registry_unavailable", "service_unavailable"] as const) {
    assert.deepEqual(parseAdminAccessResult({ status }), { status });
  }
  assert.equal(parseAdminAccessResult({ status: "allowed", data: { ...serverSession, admin: { ...serverSession.admin, enabled: false } } }), null);
  assert.equal(parseAdminAccessResult({ status: "allowed", data: serverSession })?.status, "allowed");
});

test("admin list parsing preserves a genuine empty page and rejects malformed rows", () => {
  const empty = parseAdminList({ items: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 }, freshness: "2026-12-20T00:00:00.000Z" });
  assert.equal(empty?.items.length, 0);
  assert.equal(empty?.pagination.totalPages, 0);
  assert.equal(parseAdminList({ items: [{ id: "valid" }, { noId: true }], pagination: { page: 1, pageSize: 10, total: 2, totalPages: 1 }, freshness: "2026-12-20T00:00:00.000Z" }), null);
  assert.equal(parseAdminList({ items: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: -1 }, freshness: "2026-12-20T00:00:00.000Z" }), null);
});

test("admin seller and subscription DTOs preserve incomplete onboarding and failed states", () => {
  const seller = {
    id: "seller-test", sellerName: "Test Seller", sellerEmail: "seller@example.com", emailVerified: true,
    lifecycleStatus: "active", store: null,
    subscription: { planId: null, status: "none", expiresAt: null, accessSource: "none" },
    issues: ["No store has been created; onboarding is incomplete."], createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z",
  };
  assert.equal(parseAdminSeller(seller)?.store, null);
  assert.equal(parseAdminSeller({ ...seller, store: { id: "store-test" } }), null);
  const subscription = {
    id: "subscription-test", sellerId: "seller-test", storeSlug: "test-store", planId: "month", status: "failed",
    startsAt: null, endsAt: null, paymentState: "failed", accessSource: "none", updatedAt: "2026-12-20T00:00:00.000Z",
  };
  assert.equal(parseAdminSubscription(subscription)?.status, "failed");
  assert.equal(parseAdminSubscription({ ...subscription, status: "unknown" }), null);
});

test("admin subscription-order recovery DTOs preserve unresolved state and audit requirements", () => {
  const order = {
    id: "order-test", sellerId: "seller-test", storeSlug: "test-store", planId: "month", status: "reconciliation",
    providerOrderId: null, providerPaymentId: null, amountMinor: 29900, currency: "INR",
    createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z",
  };
  assert.equal(parseAdminSubscriptionOrder(order)?.providerOrderId, null);
  assert.equal(parseAdminSubscriptionOrder({ ...order, amountMinor: 29900.5 }), null);
  const audit = {
    id: "audit-test", actorAuthUserId: testAuthId, actorEmail: "admin@example.com", action: "subscription.order_reconcile",
    targetType: "subscription_order", targetId: "order-test", targetLabel: "order_test", reason: "Provider dashboard evidence",
    occurredAt: "2026-12-20T00:00:00.000Z", beforeSummary: null, afterSummary: null, correlationId: "corr-test",
  };
  assert.equal(parseAdminSubscriptionOrderReconcileResult({ order, audit })?.order.status, "reconciliation");
  assert.equal(parseAdminSubscriptionOrderReconcileResult({ order, audit: { ...audit, actorAuthUserId: "invalid" } }), null);
});

test("admin intervention validation requires a reason and explicit confirmation", () => {
  assert.match(validateAdminReason("short") ?? "", /at least 10/);
  assert.equal(validateAdminReason("A documented operational reason"), null);
  assert.match(validateAdminConfirmation(false, "seller") ?? "", /Confirm/);
  assert.equal(validateAdminConfirmation(true, "seller"), null);
  assert.deepEqual(validateLifecycleInput({ desiredState: "suspended", reason: "short", confirmation: false, expectedUpdatedAt: "2026-12-20T00:00:00.000Z" }).confirmation !== undefined, true);
  assert.equal(validateSubscriptionInterventionInput({ action: "manual_grant", newEndsAt: "2027-01-01T00:00:00.000Z", reason: "A documented access reason", confirmation: false, expectedUpdatedAt: "2026-12-20T00:00:00.000Z" }).confirmation !== undefined, true);
});

test("all requested admin sections are present exactly once", () => {
  assert.deepEqual(ADMIN_SECTIONS.map((section) => section.id), ["overview", "sellers", "subscriptions", "payments", "contacts", "email", "jobs", "webhooks", "registry", "audit"]);
  assert.equal(new Set(ADMIN_SECTIONS.map((section) => section.id)).size, ADMIN_SECTIONS.length);
});

test("admin subscription-order recovery is explicitly unavailable without provider configuration", async () => {
  const keys = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"] as const;
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
  for (const key of keys.slice(2)) delete process.env[key];
  const id = "11111111-1111-4111-8111-111111111111";
  const request = new NextRequest(`http://test.local/api/admin/subscription-orders/${id}/reconcile`, { method: "PATCH", body: "{}", headers: { "Content-Type": "application/json" } });
  try {
    const response = await PATCH(request, { params: Promise.resolve({ path: ["subscription-orders", id, "reconcile"] }) });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "not_configured");
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  } finally {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("the real disconnected admin boundary is no-store and does not expose diagnostics", async () => {
  const response = adminApiUnavailable();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const body = await response.json() as Record<string, unknown>;
  assert.equal(body.ok, false);
  assert.equal(body.code, "not_configured");
  assert.equal(typeof body.correlationId, "string");
  assert.equal(response.headers.get("x-request-id"), body.correlationId);
  assert.equal("stack" in body, false);
  assert.equal("secret" in body, false);
});
