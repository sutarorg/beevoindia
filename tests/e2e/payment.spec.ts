import { expect, test, type Page, type Route } from "@playwright/test";
import { emptyOnboardingDraft, ONBOARDING_DRAFT_KEY } from "@/lib/auth/draft";
import type { OnboardingDraft } from "@/lib/auth/contracts";

type MockPaymentResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};
type MockCheckoutOptions = {
  modal: { ondismiss: () => void };
  handler: (response: MockPaymentResponse) => void;
};

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

function plannedDraft(): OnboardingDraft {
  const draft = emptyOnboardingDraft();
  draft.currentStep = 5;
  draft.furthestStep = 5;
  draft.business = { name: "Test Physical Goods", category: "clothing", contactName: "Asha Seller" };
  draft.store = { displayName: "My Physical Store", slug: "my-physical-store", description: "", logo: null };
  draft.contact = { whatsappCountryCode: "+91", whatsappNumber: "9876543210", businessEmail: "", businessPhone: "" };
  draft.plan = "quarter";
  return draft;
}

async function seedDraft(page: Page, draft: OnboardingDraft) {
  await page.addInitScript(({ key, value }) => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be unavailable */ }
  }, { key: ONBOARDING_DRAFT_KEY, value: draft });
}

async function installCheckout(page: Page) {
  await page.addInitScript(() => {
    const target = window as unknown as {
      __checkoutOptions?: MockCheckoutOptions;
      __checkoutFailure?: (response: unknown) => void;
      Razorpay?: unknown;
    };
    target.Razorpay = class {
      constructor(options: MockCheckoutOptions) {
        target.__checkoutOptions = options;
      }
      open() { /* the test triggers the callback explicitly */ }
      on(_event: "payment.failed", callback: (response: unknown) => void) {
        target.__checkoutFailure = callback;
      }
    };
  });
}

async function mockOrder(page: Page, orderBody?: { planId?: string }) {
  await page.route("**/api/onboarding/payment/order", async (route) => {
    if (orderBody) Object.assign(orderBody, JSON.parse(route.request().postData() ?? "{}"));
    await fulfillJson(route, {
      ok: true,
      data: {
        orderId: "order_test",
        checkout: { key: "rzp_test_publishable", amount: 79900, currency: "INR", orderId: "order_test", description: "3 months" },
      },
    });
  });
}

async function openCheckout(page: Page) {
  await page.getByRole("button", { name: /Pay ₹799 for 3 months/ }).click();
  await page.waitForFunction(() => Boolean((window as unknown as { __checkoutOptions?: unknown }).__checkoutOptions));
}

async function dismissCheckout(page: Page) {
  await page.evaluate(() => {
    const target = window as unknown as { __checkoutOptions: MockCheckoutOptions };
    target.__checkoutOptions.modal.ondismiss();
  });
}

async function completeCheckout(page: Page) {
  await page.evaluate(() => {
    const target = window as unknown as { __checkoutOptions: MockCheckoutOptions };
    target.__checkoutOptions.handler({
      razorpay_payment_id: "pay_test",
      razorpay_order_id: "order_test",
      razorpay_signature: "sig_test",
    });
  });
}

async function failCheckout(page: Page) {
  await page.evaluate(() => {
    const target = window as unknown as { __checkoutFailure: (response: unknown) => void };
    target.__checkoutFailure({ error: { description: "Test failure" } });
  });
}

test("checkout dismissal preserves the draft and selected plan", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  await mockOrder(page);
  await page.goto("/onboarding/payment");
  await openCheckout(page);
  await expect(page.getByText("Payment pending", { exact: true })).toBeVisible();
  await dismissCheckout(page);
  await expect(page.getByText("Checkout closed", { exact: true })).toBeVisible();
  const saved = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? "{}") as OnboardingDraft, ONBOARDING_DRAFT_KEY);
  expect(saved.plan).toBe("quarter");
  expect(saved.paymentOrderId).toBe("order_test");
  await expect(page.getByRole("button", { name: /Pay ₹799 for 3 months/ })).toBeVisible();
});

test("payment success follows server verification and sends no client amount", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  const orderBody: { planId?: string; amount?: number; currency?: string } = {};
  let verificationBody: unknown;
  await mockOrder(page, orderBody);
  await page.route("**/api/onboarding/payment/verify", async (route) => {
    verificationBody = JSON.parse(route.request().postData() ?? "{}");
    await fulfillJson(route, { ok: true, data: { status: "verified", entitlement: "active", orderId: "order_test" } });
  });
  await page.goto("/onboarding/payment");
  await openCheckout(page);
  await completeCheckout(page);
  await expect(page.getByText("Payment verified", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue to seller dashboard/ })).toBeVisible();
  expect(orderBody).toEqual({ planId: "quarter" });
  expect(verificationBody).toEqual({ paymentId: "pay_test", orderId: "order_test", signature: "sig_test" });
});

test("an unverified callback remains in reconciliation instead of activating access", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  await mockOrder(page);
  await page.route("**/api/onboarding/payment/verify", async (route) => {
    await fulfillJson(route, { ok: false, code: "payment_pending", message: "Pending" });
  });
  await page.goto("/onboarding/payment");
  await openCheckout(page);
  await completeCheckout(page);
  await expect(page.getByText("Verification pending", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue to seller dashboard/ })).toHaveCount(0);
});

test("missing Checkout is an explicit unavailable state, never a success", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await mockOrder(page);
  await page.goto("/onboarding/payment");
  await page.getByRole("button", { name: /Pay ₹799 for 3 months/ }).click();
  await expect(page.getByText("Checkout unavailable", { exact: true })).toBeVisible();
  await expect(page.getByText("Payment verified", { exact: true })).toHaveCount(0);
});

test("a saved pending order is reconciled on refresh", async ({ page }) => {
  const draft = plannedDraft();
  draft.paymentOrderId = "order_pending";
  await seedDraft(page, draft);
  await page.route("**/api/onboarding/payment/status?orderId=*", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "pending", entitlement: "none", orderId: "order_pending" } });
  });
  await page.goto("/onboarding/payment");
  await expect(page.getByText("Payment pending", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check payment status" })).toBeVisible();
});

test("a Checkout payment failure preserves the plan and never grants access", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  await mockOrder(page);
  await page.goto("/onboarding/payment");
  await openCheckout(page);
  await failCheckout(page);
  await expect(page.getByText("Payment failed", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue to seller dashboard/ })).toHaveCount(0);
  const saved = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? "{}") as OnboardingDraft, ONBOARDING_DRAFT_KEY);
  expect(saved.plan).toBe("quarter");
  expect(saved.paymentOrderId).toBe("order_test");
});

test("a verified response for a different order stays in reconciliation", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  await mockOrder(page);
  await page.route("**/api/onboarding/payment/verify", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "verified", entitlement: "active", orderId: "order_other" } });
  });
  await page.goto("/onboarding/payment");
  await openCheckout(page);
  await completeCheckout(page);
  await expect(page.getByText("Order status needs review", { exact: true })).toBeVisible();
  await expect(page.getByText("Payment verified", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Continue to seller dashboard/ })).toHaveCount(0);
});

test("an incomplete server order response never opens Checkout", async ({ page }) => {
  await seedDraft(page, plannedDraft());
  await installCheckout(page);
  await page.route("**/api/onboarding/payment/order", async (route) => {
    await fulfillJson(route, { ok: true, data: { orderId: "order_test" } });
  });
  await page.goto("/onboarding/payment");
  await page.getByRole("button", { name: /Pay ₹799 for 3 months/ }).click();
  await expect(page.getByText("Order not created", { exact: true })).toBeVisible();
  await expect(page.getByText("Checkout unavailable", { exact: true })).toHaveCount(0);
  const checkout = await page.evaluate(() => Boolean((window as unknown as { __checkoutOptions?: unknown }).__checkoutOptions));
  expect(checkout).toBe(false);
});
