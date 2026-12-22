import assert from "node:assert/strict";
import test from "node:test";
import {
  addCartItem,
  cartStorageKey,
  parseCartSnapshot,
  removeCartItem,
  updateCartItemQuantity,
} from "../lib/store/cart";
import type { CartItem, PublicOrder } from "../lib/store/contracts";
import { GENERIC_ORDER_LOOKUP_MESSAGE } from "../lib/store/contracts";
import { createCheckoutIntent, getOrderConfirmation, parsePublicOrder, trackOrder } from "../lib/store/client";
import { productJsonLd } from "../lib/store/structured-data";
import { SHOWCASE_STORES } from "../lib/store/showcase";
import { EMPTY_CHECKOUT, normaliseCheckout, validateCheckout } from "../lib/store/validation";

const item: CartItem = {
  productId: "product-1",
  productSlug: "product-one",
  productName: "Sample product",
  variantId: "variant-1",
  variantLabel: "M",
  image: null,
  quantity: 1,
  priceMinor: 129900,
  serverBacked: false,
};

const order: PublicOrder = {
  orderId: "order-1",
  reference: "BEV-AAAAAAAAAAAA",
  storeSlug: "clothing-preview",
  currency: "INR",
  status: "request_saved",
  createdAt: "2026-12-20T10:00:00.000Z",
  items: [{
    productId: "product-1",
    productName: "Sample product",
    variantId: "variant-1",
    variantLabel: "M",
    quantity: 1,
    unitPriceMinor: 129900,
    lineTotalMinor: 129900,
    image: null,
  }],
  subtotalMinor: 129900,
  shippingStatus: "seller_confirmation_required",
  events: [{ type: "request_saved", at: "2026-12-20T10:00:00.000Z" }],
};

test("four showcase stores are isolated and never server-backed", () => {
  assert.equal(SHOWCASE_STORES.length, 4);
  assert.equal(new Set(SHOWCASE_STORES.map((store) => store.slug)).size, 4);
  for (const store of SHOWCASE_STORES) {
    assert.equal(store.source, "showcase");
    assert.equal(store.serverBacked, false);
    assert.ok(store.products.every((product) => !product.serverBacked));
    assert.ok(store.products.every((product) => product.variants.every((variant) => variant.availability === "unknown")));
    assert.equal(productJsonLd(store, store.products[0]), null);
  }
});

test("cart snapshots are store-scoped and malformed data is ignored", () => {
  assert.notEqual(cartStorageKey("clothing-preview"), cartStorageKey("home-preview"));
  const snapshot = { version: 1 as const, storeSlug: "clothing-preview", items: [item] };
  assert.deepEqual(parseCartSnapshot(snapshot, "clothing-preview"), [item]);
  assert.deepEqual(parseCartSnapshot(snapshot, "home-preview"), []);
  assert.deepEqual(parseCartSnapshot({ ...snapshot, items: [{ ...item, quantity: 0 }] }, "clothing-preview"), []);
  assert.deepEqual(parseCartSnapshot({ ...snapshot, items: [{ ...item, image: { src: "https://evil.example/x.webp", alt: "x", width: 1, height: 1 } }] }, "clothing-preview"), []);
  assert.deepEqual(parseCartSnapshot(null, "clothing-preview"), []);
});

test("cart operations preserve variants and cap quantities", () => {
  const added = addCartItem([item], { ...item, quantity: 2 });
  assert.equal(added[0].quantity, 3);
  assert.equal(updateCartItemQuantity(added, item.productId, item.variantId, 200)[0].quantity, 99);
  assert.equal(updateCartItemQuantity(added, item.productId, item.variantId, 0), added);
  assert.deepEqual(removeCartItem(added, item.productId, item.variantId), []);
});

test("checkout validation normalizes input and explains errors", () => {
  const valid = normaliseCheckout({
    ...EMPTY_CHECKOUT,
    fullName: "  Test   Customer ",
    phone: "+91 98765-43210",
    email: "TEST@EXAMPLE.COM",
    addressLine1: "12 Test Street",
    locality: "Test Area",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411001",
  });
  assert.equal(valid.fullName, "Test Customer");
  assert.equal(valid.phone, "+919876543210");
  assert.equal(valid.email, "test@example.com");
  assert.deepEqual(validateCheckout(valid), {});
  const errors = validateCheckout(EMPTY_CHECKOUT);
  assert.ok(errors.fullName && errors.phone && errors.pincode && errors.addressLine1);
  assert.equal(errors.email, undefined);
});

test("order parser strips customer fields and rejects incomplete confirmations", () => {
  const withPii = { ...order, customer: { name: "Private Customer", phone: "9876543210" } };
  const parsed = parsePublicOrder(withPii, "clothing-preview");
  assert.ok(parsed);
  assert.equal("customer" in parsed, false);
  assert.equal(parsePublicOrder({ ...order, events: [] }, "clothing-preview"), null);
  assert.equal(parsePublicOrder({ ...order, subtotalMinor: 1 }, "clothing-preview"), null);
  assert.equal(parsePublicOrder(order, "home-preview"), null);
  assert.equal(parsePublicOrder({ ...order, currency: "USD" }, "clothing-preview"), null);
  assert.ok(parsePublicOrder({
    ...order,
    status: "whatsapp_opened",
    events: [
      { type: "request_saved", at: "2026-12-20T10:00:00.000Z" },
      { type: "whatsapp_opened", at: "2026-12-20T10:01:00.000Z" },
      { type: "whatsapp_opened", at: "2026-12-20T10:02:00.000Z" },
    ],
  }, "clothing-preview"));
  assert.equal(parsePublicOrder({ ...order, reference: "not-a-reference" }, "clothing-preview"), null);
  assert.equal(parsePublicOrder({
    ...order,
    status: "whatsapp_opened",
    events: [
      { type: "request_saved", at: "2026-12-20T10:00:00.000Z" },
      { type: "whatsapp_opened", at: "2026-12-20T09:00:00.000Z" },
    ],
  }, "clothing-preview"), null);
  assert.equal(parsePublicOrder({
    ...order,
    status: "message_sent",
    events: [{ type: "request_saved", at: "2026-12-20T10:00:00.000Z" }],
  }, "clothing-preview"), null);
});

test("structured data is limited to one visible server-backed available offer", () => {
  const store = { ...SHOWCASE_STORES[0], serverBacked: true, source: "server" as const };
  const product = { ...store.products[0], serverBacked: true, variants: [{ ...store.products[0].variants[0], availability: "available" as const }] };
  const jsonLd = productJsonLd(store, product);
  assert.equal(jsonLd?.offers.price, "1299.00");
  assert.equal(jsonLd?.offers.availability, "https://schema.org/InStock");
  assert.equal(productJsonLd(store, { ...product, variants: store.products[0].variants }), null);
  assert.equal(productJsonLd(store, { ...product, variants: [{ ...product.variants[0], availability: "unknown" }] }), null);
});

test("checkout client accepts cookie-based success and rejects bearer tokens or unsafe WhatsApp URLs", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, data: { order, handoffUrl: null } }), { status: 200 });
    const saved = await createCheckoutIntent("clothing-preview", { items: [], customer: EMPTY_CHECKOUT }, "key-12345678");
    assert.equal(saved.ok, true);
    if (saved.ok) assert.equal("accessToken" in saved.data, false);
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, data: { order, accessToken: "a".repeat(32), handoffUrl: null } }), { status: 200 });
    const bearer = await createCheckoutIntent("clothing-preview", { items: [], customer: EMPTY_CHECKOUT }, "key-12345678");
    assert.equal(bearer.ok, false);
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, data: { order, handoffUrl: "https://wa.me/919876543210?text=private" } }), { status: 200 });
    const unsafe = await createCheckoutIntent("clothing-preview", { items: [], customer: EMPTY_CHECKOUT }, "key-12345678");
    assert.equal(unsafe.ok, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("confirmation uses reference-only cookie lookup and isolates legacy exchange", async () => {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  let sentBody: Record<string, unknown> | null = null;
  let sentPath = "";
  try {
    globalThis.fetch = async (input, init) => {
      requests += 1;
      sentPath = String(input);
      sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({ ok: true, data: { order } }), { status: 200 });
    };
    const missingReference = await getOrderConfirmation("clothing-preview", "");
    assert.equal(missingReference.ok, false);
    assert.equal(requests, 0);
    const result = await getOrderConfirmation("clothing-preview", "BEV-AAAAAAAAAAAA");
    assert.equal(result.ok, true);
    assert.equal(requests, 1);
    assert.match(sentPath, /\/orders\/confirmation$/);
    assert.deepEqual(sentBody, { reference: "BEV-AAAAAAAAAAAA" });
    const legacy = await getOrderConfirmation("clothing-preview", "BEV-AAAAAAAAAAAA", "a".repeat(32));
    assert.equal(legacy.ok, true);
    assert.equal(requests, 2);
    assert.match(sentPath, /\/orders\/exchange$/);
    assert.deepEqual(sentBody, { reference: "BEV-AAAAAAAAAAAA", accessToken: "a".repeat(32) });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("tracking invalid, expired, and missing lookups share one non-enumerating response", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const messages: string[] = [];
    for (const code of ["invalid_link", "expired_link", "not_found"]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ ok: false, code, message: `secret-${code}` }), { status: 404 });
      const result = await trackOrder("clothing-preview", "BEV-AAAAAAAAAAAA");
      assert.equal(result.ok, false);
      if (!result.ok) messages.push(result.message);
    }
    assert.deepEqual(messages, [GENERIC_ORDER_LOOKUP_MESSAGE, GENERIC_ORDER_LOOKUP_MESSAGE, GENERIC_ORDER_LOOKUP_MESSAGE]);
    assert.ok(messages.every((message) => !message.includes("secret")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
