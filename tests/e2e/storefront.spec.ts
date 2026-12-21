import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const STORE = "clothing-preview";
const PRODUCT = `${STORE}/product/linen-everyday-shirt`;
const TOKEN = "a".repeat(32);
const REFERENCE = "BEV-AAAAAAAAAAAA";

const order = {
  orderId: "order-test-1",
  reference: REFERENCE,
  storeSlug: STORE,
  currency: "INR" as const,
  status: "request_saved" as const,
  createdAt: "2026-12-20T10:00:00.000Z",
  items: [{
    productId: "clothing-linen-shirt",
    productName: "Linen everyday shirt",
    variantId: "clothing-linen-shirt-sage-m",
    variantLabel: "Sage · M",
    quantity: 1,
    unitPriceMinor: 129900,
    lineTotalMinor: 129900,
    image: null,
  }],
  subtotalMinor: 129900,
  shippingStatus: "seller_confirmation_required" as const,
  events: [{ type: "request_saved" as const, at: "2026-12-20T10:00:00.000Z" }],
};

function jsonRoute(route: import("@playwright/test").Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

async function addPreviewItem(page: Page) {
  await page.goto(`http://127.0.0.1:3000/store/${PRODUCT}`);
  await page.getByRole("button", { name: "Add preview item to cart" }).click();
  await expect(page.locator(".store-cart-count")).toHaveText("1");
}

async function fillCheckout(page: Page) {
  await page.locator("#checkout-fullName").fill("Test Customer");
  await page.locator("#checkout-phone").fill("9876543210");
  await page.locator("#checkout-addressLine1").fill("12 Test Street");
  await page.locator("#checkout-locality").fill("Test Area");
  await page.locator("#checkout-city").fill("Pune");
  await page.locator("#checkout-state").fill("Maharashtra");
  await page.locator("#checkout-pincode").fill("411001");
}

test("four labelled showcase previews use isolated store chrome", async ({ page }) => {
  for (const slug of ["clothing-preview", "jewellery-preview", "home-preview", "beauty-preview"]) {
    await page.goto(`http://127.0.0.1:3000/store/${slug}`);
    await expect(page.locator(".store-preview-label").first()).toContainText("Showcase preview");
    await expect(page.locator(".store-product-card")).toHaveCount(3);
    await expect(page.locator(".site-header")).toHaveCount(0);
    await expect(page.locator(".store-footer")).toContainText("not live inventory");
  }
});

test("gallery, variants, and store-scoped cart survive refresh with reversible removal", async ({ page }) => {
  await page.goto(`http://127.0.0.1:3000/store/${PRODUCT}`);
  await page.getByRole("button", { name: "Next product image" }).click();
  // Streaming can briefly retain a hidden route fallback; assert the visible UI status.
  await expect(page.locator(".store-gallery-controls p:visible")).toHaveText("Image 2 of 2");
  await page.getByRole("button", { name: "View larger product image" }).click();
  await expect(page.getByRole("dialog", { name: "Larger product image" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Larger product image" })).not.toBeVisible();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add preview item to cart" }).click();
  await expect(page.locator(".store-cart-count")).toHaveText("1");
  await page.reload();
  await expect(page.locator(".store-cart-count")).toHaveText("1");
  await page.goto(`http://127.0.0.1:3000/store/${STORE}/cart`);
  await expect(page.locator(".store-cart-line")).toHaveCount(1);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator(".store-cart-line")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".store-cart-line")).toHaveCount(1);
  await page.goto("http://127.0.0.1:3000/store/home-preview/cart");
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();
});

test("checkout preserves input and reuses an idempotency key only for an unchanged retry", async ({ page }) => {
  await addPreviewItem(page);
  const keys: string[] = [];
  await page.route(`**/api/store/v1/stores/${STORE}/checkout-intents`, async (route) => {
    keys.push(route.request().headers()["idempotency-key"] ?? "");
    await jsonRoute(route, { ok: false, code: "not_configured", message: "test unavailable" }, 503);
  });
  await page.goto(`http://127.0.0.1:3000/store/${STORE}/checkout`);
  await page.getByRole("button", { name: "Save order request" }).click();
  await expect(page.locator(".store-field-error").first()).toContainText("full name");
  await fillCheckout(page);
  await page.getByRole("button", { name: "Save order request" }).click();
  await expect(page.locator(".store-alert-error")).toContainText("No order was saved");
  await expect(page.locator("#checkout-fullName")).toHaveValue("Test Customer");
  await page.getByRole("button", { name: "Save order request" }).click();
  await expect(page.locator(".store-alert-error")).toBeVisible();
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
  await page.locator("#checkout-fullName").fill("Changed Customer");
  await page.getByRole("button", { name: "Save order request" }).click();
  await expect(page.locator(".store-alert-error")).toBeVisible();
  expect(keys).toHaveLength(3);
  expect(keys[2]).not.toBe(keys[0]);
});

test("rapid duplicate submit events produce only one checkout intent", async ({ page }) => {
  await addPreviewItem(page);
  let requests = 0;
  await page.route(`**/api/store/v1/stores/${STORE}/checkout-intents`, async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 100));
    await jsonRoute(route, { ok: false, code: "not_configured", message: "test unavailable" }, 503);
  });
  await page.goto(`http://127.0.0.1:3000/store/${STORE}/checkout`);
  await fillCheckout(page);
  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>("form.store-checkout-form");
    form?.requestSubmit();
    form?.requestSubmit();
  });
  await expect(page.locator(".store-alert-error")).toBeVisible();
  expect(requests).toBe(1);
});

test("valid server states keep saved, WhatsApp, message, and seller confirmation distinct", async ({ page }) => {
  await addPreviewItem(page);
  await page.route(`**/api/store/v1/stores/${STORE}/checkout-intents`, (route) => jsonRoute(route, {
    ok: true,
    data: { order, accessToken: TOKEN, handoffUrl: "https://wa.me/919876543210" },
  }));
  await page.route(`**/api/store/v1/stores/${STORE}/orders/confirmation`, (route) => jsonRoute(route, {
    ok: true,
    data: {
      order: {
        ...order,
        status: "message_sent",
        events: [
          { type: "request_saved", at: "2026-12-20T10:00:00.000Z" },
          { type: "whatsapp_opened", at: "2026-12-20T10:01:00.000Z" },
          { type: "message_sent", at: "2026-12-20T10:02:00.000Z" },
        ],
      },
    },
  }));
  await page.route("https://wa.me/**", (route) => route.fulfill({ status: 200, body: "test handoff" }));
  await page.goto(`http://127.0.0.1:3000/store/${STORE}/checkout`);
  await fillCheckout(page);
  await page.getByRole("button", { name: "Save order request" }).click();
  await expect(page.locator(".store-success-heading h1")).toHaveText("Order request saved");
  await expect(page.locator(".store-success-heading")).toContainText(REFERENCE);
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Open WhatsApp" }).click();
  (await popup).close();
  await expect(page.getByText("WhatsApp was opened. This does not confirm that a message was sent, delivered, or read.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: /View secure confirmation/ }).click();
  await expect(page).toHaveURL(new RegExp(`/order/${TOKEN}\\?reference=${REFERENCE}$`));
  await expect(page.locator(".store-success-heading h1")).toHaveText("Message sent");
  await expect(page.locator(".store-status-steps")).toContainText("Seller confirmed");
  await expect(page.locator(".store-status-steps")).toContainText("Not reported yet");
  await expect(page.locator("body")).not.toContainText("Test Customer");
});

test("tracking requires both credentials and returns the same non-enumerating failure", async ({ page }) => {
  await page.goto(`http://127.0.0.1:3000/store/${STORE}/track`);
  let lookupCode = "invalid_link";
  let requests = 0;
  await page.route(`**/api/store/v1/stores/${STORE}/orders/track`, (route) => {
    requests += 1;
    return jsonRoute(route, { ok: false, code: lookupCode, message: `secret-${lookupCode}` }, 404);
  });
  await page.getByRole("button", { name: "Track request" }).click();
  await expect(page.locator(".store-alert-error")).toContainText("both your order reference and private access token");
  expect(requests).toBe(0);
  await page.locator("#tracking-reference").fill(REFERENCE);
  await page.locator("#tracking-token").fill(TOKEN);
  const messages: string[] = [];
  for (const code of ["invalid_link", "expired_link", "not_found"]) {
    lookupCode = code;
    await page.getByRole("button", { name: "Track request" }).click();
    const alert = page.locator(".store-alert-error");
    await expect(alert).toBeVisible();
    messages.push(await alert.textContent() ?? "");
  }
  expect(new Set(messages).size).toBe(1);
  expect(messages[0]).not.toContain("secret");
  expect(requests).toBe(3);
});

test("private and showcase routes are noindex without customer metadata or JSON-LD", async ({ page }) => {
  const routes = [
    `/store/${STORE}/cart`,
    `/store/${STORE}/checkout`,
    `/store/${STORE}/track`,
    `/store/${STORE}/order/${TOKEN}?reference=${REFERENCE}`,
    `/store/${STORE}/product/linen-everyday-shirt`,
  ];
  for (const route of routes) {
    await page.goto(`http://127.0.0.1:3000${route}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("Test Customer");
  }
});

test("storefront routes reflow without horizontal overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const routes = [
    `/store/${STORE}`,
    `/store/${STORE}/collection/everyday-clothing`,
    `/store/${STORE}/product/linen-everyday-shirt`,
    `/store/${STORE}/cart`,
    `/store/${STORE}/checkout`,
    `/store/${STORE}/order/${TOKEN}?reference=${REFERENCE}`,
    `/store/${STORE}/track`,
  ];
  for (const route of routes) {
    await page.goto(`http://127.0.0.1:3000${route}`);
    await page.waitForTimeout(100);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(fits, route).toBe(true);
  }
});

test("disconnected customer order APIs are explicit and no-store", async ({ request }) => {
  for (const suffix of ["checkout-intents", "orders/confirmation", "orders/track"]) {
    const response = await request.post(`http://127.0.0.1:3000/api/store/v1/stores/${STORE}/${suffix}`, { data: {} });
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "not_configured" });
  }
});

test("axe checks pass for all seven storefront route types at mobile and desktop", async ({ page }, testInfo) => {
  testInfo.setTimeout(300_000);
  const routes = [
    `/store/${STORE}`,
    `/store/${STORE}/collection/everyday-clothing`,
    `/store/${STORE}/product/linen-everyday-shirt`,
    `/store/${STORE}/cart`,
    `/store/${STORE}/checkout`,
    `/store/${STORE}/order/${TOKEN}?reference=${REFERENCE}`,
    `/store/${STORE}/track`,
  ];
  const failures: unknown[] = [];
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const route of routes) {
      await page.goto(`http://127.0.0.1:3000${route}`);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      if (results.violations.length) failures.push({ width, route, violations: results.violations.map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => node.target) })) });
    }
  }
  await testInfo.attach("storefront-axe-results.json", { body: JSON.stringify(failures, null, 2), contentType: "application/json" });
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});
