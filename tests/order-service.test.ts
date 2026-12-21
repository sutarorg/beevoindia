import assert from "node:assert/strict";
import test from "node:test";
import { BackendError } from "../lib/backend/errors";
import { checkoutAccessToken, hashAccessToken, validAccessToken } from "../lib/backend/crypto";
import { recordSellerPayment, updateSellerOrderStatus } from "../lib/backend/order-service";
import { toPublicOrder, validCheckoutResult, type OrderItemRow, type OrderRow } from "../lib/backend/orders";
import type { DbClient } from "../lib/backend/supabase";

const reference = "BEV-AAAAAAAAAAAA";
const row: OrderRow = {
  id: "order-1", reference, store_slug: "clothing-preview", status: "request_saved",
  created_at: "2026-12-20T10:00:00.000Z", subtotal_minor: 1000, currency: "INR",
  shipping_status: "seller_confirmation_required",
};
const items: OrderItemRow[] = [{
  id: "item-1", product_id: "product-1", product_name: "Product", variant_id: null,
  variant_label: null, quantity: 1, unit_price_minor: 1000, line_total_minor: 1000,
  image_media_id: null,
}];
const events = [{ id: "event-1", type: "request_saved" as const, at: "2026-12-20T10:00:00.000Z" }];

function invalid(promise: Promise<unknown>) {
  return assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof BackendError);
    assert.equal(error.code, "invalid_request");
    return true;
  });
}

test("server order mapping rejects unsafe references and inconsistent event histories", () => {
  const publicOrder = toPublicOrder(row, items, events);
  assert.equal(publicOrder.reference, reference);
  assert.equal(publicOrder.totalMinor, 1000);
  assert.equal("customer" in publicOrder, false);
  assert.throws(() => toPublicOrder({ ...row, reference: "BEV-1001" }, items, events), /Unsafe order state/);
  assert.throws(() => toPublicOrder({ ...row, status: "message_sent" }, items, events), /inconsistent order history/);
  assert.throws(() => toPublicOrder(row, items, [{ ...events[0], at: "not-a-date" }]), /Unsafe order event history/);
});

test("checkout response validation requires a complete sanitized order", () => {
  const result = { order: toPublicOrder(row, items, events), accessToken: "a".repeat(32), handoffUrl: null };
  assert.ok(validCheckoutResult(result, "clothing-preview"));
  assert.equal(validCheckoutResult({ ...result, order: { ...result.order, reference: "bad" } }, "clothing-preview"), null);
  assert.equal(validCheckoutResult({ ...result, order: { ...result.order, items: [] } }, "clothing-preview"), null);
  assert.equal(validCheckoutResult({ ...result, handoffUrl: "https://wa.me/919876543210?text=private" }, "clothing-preview"), null);
});

test("seller payment validation rejects malformed shapes, sub-paise amounts, and impossible dates", async () => {
  let calls = 0;
  const client = { rpc: async () => { calls += 1; return { data: null, error: null }; } } as unknown as DbClient;
  const valid = { amount: "12.34", method: "cash", date: "2026-12-20", note: "Received" };
  for (const input of [null, { ...valid, amount: "1.001" }, { ...valid, amount: -1 }, { ...valid, date: "2026-02-30" }, { ...valid, method: "card" }, { ...valid, note: "x".repeat(1001) }]) {
    await invalid(recordSellerPayment(client, "seller-1", "order-1", input));
  }
  assert.equal(calls, 0);
  await invalid(updateSellerOrderStatus(client, "seller-1", "order-1", null));
  await invalid(updateSellerOrderStatus(client, "seller-1", "order-1", { status: "confirmed", note: "x".repeat(1001) }));
  assert.equal(calls, 0);
});

test("seller payment validation passes an exact paise amount to the owner-scoped RPC", async () => {
  const captured: { args?: Record<string, unknown> } = {};
  const client = {
    rpc: async (_name: string, input: Record<string, unknown>) => {
      captured.args = input;
      return {
        data: { ok: true, payment: { id: "payment-1", amount_minor: input.p_amount_minor, method: input.p_method, payment_date: input.p_payment_date, note: input.p_note, recorded_at: "2026-12-20T10:00:00.000Z" } },
        error: null,
      };
    },
  } as unknown as DbClient;
  const result = await recordSellerPayment(client, "seller-1", "order-1", { amount: 12.34, method: "upi", date: "2026-12-20", note: "Received" });
  assert.equal(result.amount, 12.34);
  assert.equal(captured.args?.p_amount_minor, 1234);
  assert.equal(captured.args?.p_seller_id, "seller-1");
});

test("checkout access tokens are scoped, replay-stable, and require a secret pepper", () => {
  const previous = process.env.STORE_TOKEN_PEPPER;
  const storeA = "11111111-1111-4111-8111-111111111111";
  const storeB = "22222222-2222-4222-8222-222222222222";
  const keyA = "checkout-key-1";
  const keyB = "checkout-key-2";
  try {
    process.env.STORE_TOKEN_PEPPER = "fixture-only-pepper-with-at-least-32-characters";
    const token = checkoutAccessToken(storeA, keyA);
    assert.ok(validAccessToken(token));
    assert.equal(checkoutAccessToken(storeA, keyA), token);
    assert.notEqual(checkoutAccessToken(storeB, keyA), token);
    assert.notEqual(checkoutAccessToken(storeA, keyB), token);
    assert.notEqual(hashAccessToken(token), hashAccessToken(checkoutAccessToken(storeB, keyA)));
    delete process.env.STORE_TOKEN_PEPPER;
    assert.throws(
      () => checkoutAccessToken(storeA, keyA),
      (error: unknown) => error instanceof BackendError && error.code === "not_configured",
    );
  } finally {
    if (previous === undefined) delete process.env.STORE_TOKEN_PEPPER;
    else process.env.STORE_TOKEN_PEPPER = previous;
  }
});
