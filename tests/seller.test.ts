import assert from "node:assert/strict";
import test from "node:test";
import { sellerApiRoutes, sellerDashboardRoutes } from "../lib/seller/routes";
import { productDraftStorageKey } from "../lib/seller/draft";
import { isConfirmedMedia, isSavedMediaUrl } from "../lib/seller/media";

test("seller route map contains exactly 35 unique dashboard deep URLs", () => {
  assert.equal(sellerDashboardRoutes.length, 35);
  assert.equal(new Set(sellerDashboardRoutes.map((route) => route.path)).size, 35);
  assert.ok(sellerDashboardRoutes.some((route) => route.path === "/dashboard/orders/[id]/edit"));
  assert.ok(sellerDashboardRoutes.some((route) => route.path === "/dashboard/products/[id]/preview"));
  assert.ok(sellerDashboardRoutes.some((route) => route.path === "/dashboard/discounts/[id]/usage"));
});

test("seller API map keeps private resources behind same-origin boundaries", () => {
  const values = Object.values(sellerApiRoutes);
  assert.ok(values.every((route) => route.startsWith("/api/seller")));
  assert.equal(new Set(values).size, values.length);
  assert.equal(sellerApiRoutes.subscriptionPaymentOrder, "/api/seller/subscription/payment/order");
  assert.equal(sellerApiRoutes.orderPayments, "/api/seller/orders/[id]/payments");
});

test("saved media URLs exclude browser-local and unsafe schemes", () => {
  assert.equal(isSavedMediaUrl("https://cdn.example.com/product.webp"), true);
  assert.equal(isSavedMediaUrl("/images/product.webp"), true);
  for (const value of ["blob:https://seller.example/id", "data:image/png;base64,AA==", "javascript:alert(1)", "http://insecure.example/media", "//evil.example/media", "", null]) {
    assert.equal(isSavedMediaUrl(value), false, String(value));
  }
  const media = { id: "media-1", name: "product.webp", url: "https://cdn.example.com/product.webp", alt: "", position: 0, uploadStatus: "uploaded" as const };
  assert.equal(isConfirmedMedia(media), true);
  assert.equal(isConfirmedMedia({ ...media, url: "blob:https://seller.example/id" }), false);
  assert.equal(isConfirmedMedia({ ...media, uploadStatus: "pending" }), false);
});

test("product draft keys are owner- and record-scoped", () => {
  const first = productDraftStorageKey("Seller+One@example.com", "product/1");
  const otherOwner = productDraftStorageKey("seller-two@example.com", "product/1");
  const otherProduct = productDraftStorageKey("seller+one@example.com", "product/2");
  assert.notEqual(first, otherOwner);
  assert.notEqual(first, otherProduct);
  assert.ok(first.includes("seller%2Bone%40example.com"));
});
