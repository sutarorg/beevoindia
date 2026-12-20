import { expect, test, type Page, type Route } from "@playwright/test";
import type { OnboardingDraft } from "@/lib/auth/contracts";

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

async function mockOnboardingApi(page: Page, slugHandler?: (route: Route) => Promise<void>) {
  await page.route("**/api/onboarding/draft", async (route) => {
    if (route.request().method() === "GET") {
      await fulfillJson(route, { ok: false, code: "not_configured", message: "Not connected" }, 503);
      return;
    }
    const body = JSON.parse(route.request().postData() ?? "{}") as { draft: OnboardingDraft };
    await fulfillJson(route, { ok: true, data: { draft: body.draft } });
  });
  await page.route("**/api/onboarding/slug?slug=*", async (route) => {
    if (slugHandler) {
      await slugHandler(route);
      return;
    }
    await fulfillJson(route, { ok: true, data: { slug: new URL(route.request().url()).searchParams.get("slug"), available: true } });
  });
  await page.route("**/api/onboarding/submit", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { draft: OnboardingDraft };
    await fulfillJson(route, { ok: true, data: { accepted: true, draft: body.draft } });
  });
}

async function completeBusinessStep(page: Page) {
  await page.locator("#businessName").fill("Test Physical Goods");
  await page.locator("#category").selectOption("clothing");
  await page.locator("#contactName").fill("Asha Seller");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#storeName")).toBeVisible();
}

test("signup confirms verification handoff and preserves the email outside the URL", async ({ page }) => {
  await page.route("**/api/auth/signup", async (route) => {
    await fulfillJson(route, { ok: true, data: { verificationRequired: true } });
  });
  await page.goto("/signup");
  await page.locator("#email").fill("seller@example.com");
  await page.locator("#password").fill("seller123");
  await page.locator("#consent").check();
  await page.getByRole("button", { name: "Create seller account", exact: true }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  await expect(page.locator(".auth-current-email")).toContainText("seller@example.com");
  expect(new URL(page.url()).searchParams.has("email")).toBe(false);
});

test("signup shows a real pending state and prevents duplicate submission", async ({ page }) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/auth/signup", async (route) => {
    await gate;
    await fulfillJson(route, { ok: true, data: { verificationRequired: true } });
  });
  await page.goto("/signup");
  await page.locator("#email").fill("seller@example.com");
  await page.locator("#password").fill("seller123");
  await page.locator("#consent").check();
  const submit = page.locator("button[type=submit]");
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(submit).toContainText("Creating account");
  release();
  await expect(page).toHaveURL(/\/verify-email$/);
});

test("login uses the server destination and rejects an external next URL", async ({ page }) => {
  let sentNext = "";
  await page.route("**/api/auth/login", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { next: string };
    sentNext = body.next;
    await fulfillJson(route, { ok: true, data: { destination: body.next } });
  });
  await page.goto("/login?next=https://evil.example/phish");
  await page.locator("#email").fill("seller@example.com");
  await page.locator("#password").fill("seller123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  expect(sentNext).toBe("/onboarding");
});

test("login preserves a validated internal next destination and reveals password", async ({ page }) => {
  let sentNext = "";
  await page.route("**/api/auth/login", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { next: string };
    sentNext = body.next;
    await fulfillJson(route, { ok: true, data: { destination: body.next } });
  });
  await page.goto("/login?next=/onboarding/payment");
  await page.locator("#password").fill("seller123");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "password");
  await page.locator("#email").fill("seller@example.com");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding\/payment$/);
  expect(sentNext).toBe("/onboarding/payment");
});

test("forgot password uses generic copy and starts resend cooldown", async ({ page }) => {
  await page.route("**/api/auth/forgot-password", async (route) => {
    await fulfillJson(route, { ok: true, data: { accepted: true } });
  });
  await page.goto("/forgot-password");
  await page.locator("#email").fill("seller@example.com");
  await page.getByRole("button", { name: "Send reset instructions" }).click();
  await expect(page.getByText("If an account exists for this email, reset instructions will be sent.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resend reset instructions" })).toBeDisabled();
  await expect(page.locator(".auth-cooldown")).toContainText("seconds");
});

test("reset password validates matching fields and shows success only after confirmation", async ({ page }) => {
  await page.route("**/api/auth/recovery-status", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "valid" } });
  });
  await page.route("**/api/auth/reset-password", async (route) => {
    await fulfillJson(route, { ok: true, data: { updated: true } });
  });
  await page.goto("/reset-password");
  await expect(page.locator("#password")).toBeVisible();
  await page.locator("#password").fill("seller123");
  await page.locator("#confirmPassword").fill("seller124");
  await expect(page.locator(".auth-match")).toContainText("do not match");
  await page.locator("#confirmPassword").fill("seller123");
  await expect(page.locator(".auth-match")).toContainText("Passwords match");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Password updated", { exact: true })).toBeVisible();
});

test("expired recovery links link to a new request without a password form", async ({ page }) => {
  await page.goto("/reset-password?state=expired");
  await expect(page.getByText(/invalid or expired/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Request a new reset email" })).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);
});

test("verification resend acknowledges acceptance without claiming delivery", async ({ page }) => {
  await page.route("**/api/auth/verification-status", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "pending" } });
  });
  await page.route("**/api/auth/resend-verification", async (route) => {
    await fulfillJson(route, { ok: true, data: { accepted: true } });
  });
  await page.goto("/verify-email");
  await page.locator("#verify-email").fill("seller@example.com");
  await page.getByRole("button", { name: "Resend verification link" }).click();
  await expect(page.getByText(/Resend request accepted/)).toBeVisible();
  await expect(page.locator(".auth-cooldown")).toContainText("seconds");
});

test("verified status keeps a safe original destination", async ({ page }) => {
  await page.route("**/api/auth/verification-status", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "already_verified", destination: "https://evil.example/phish" } });
  });
  await page.goto("/verify-email?next=/onboarding/payment");
  await expect(page.getByText("Email verified", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue to onboarding" })).toHaveAttribute("href", "/onboarding/payment");
});

test("onboarding validates each step, skips the optional product, and reviews a plan", async ({ page }) => {
  await mockOnboardingApi(page);
  await page.goto("/onboarding");
  await completeBusinessStep(page);
  await page.locator("#storeName").fill("My Physical Store");
  await expect(page.locator(".onboarding-slug-status")).toContainText("Availability confirmed", { timeout: 10_000 });
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#whatsappNumber")).toBeVisible();
  await page.locator("#whatsappNumber").fill("123");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#whatsappNumber-error")).toBeVisible();
  await page.locator("#whatsappNumber").fill("98765 43210");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#productName")).toBeVisible();
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator('input[name="plan"]')).toHaveCount(3);
  await expect(page.locator('input[name="plan"]:checked')).toHaveCount(0);
  await page.locator('input[name="plan"][value="quarter"]').check({ force: true });
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.getByRole("heading", { name: "Review your setup" })).toBeVisible();
  await expect(page.getByText("Add later", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Continue to subscription payment/ }).click();
  await expect(page).toHaveURL(/\/onboarding\/payment$/);
  await expect(page.getByRole("heading", { name: /₹799/ })).toBeVisible();
});

test("onboarding refresh resumes the saved step and preserves values", async ({ page }) => {
  await mockOnboardingApi(page);
  await page.goto("/onboarding");
  await completeBusinessStep(page);
  await page.reload();
  await expect(page.locator("#storeName")).toBeVisible();
  await page.getByRole("button", { name: "Edit step 1: Business" }).click();
  await expect(page.locator("#businessName")).toHaveValue("Test Physical Goods");
});

test("onboarding waits for the current slug availability check", async ({ page }) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await mockOnboardingApi(page, async (route) => {
    await gate;
    await fulfillJson(route, { ok: true, data: { slug: "pending-store", available: true } });
  });
  await page.goto("/onboarding");
  await completeBusinessStep(page);
  await page.locator("#storeName").fill("Pending Store");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#slug")).toBeVisible();
  await expect(page.locator("#slug-error")).toContainText("Wait for the current slug");
  release();
  await expect(page.locator(".onboarding-slug-status")).toContainText("Availability confirmed");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#whatsappNumber")).toBeVisible();
});

test("a taken slug cannot advance and keeps the entered draft", async ({ page }) => {
  await mockOnboardingApi(page, async (route) => {
    await fulfillJson(route, { ok: true, data: { slug: "taken-store", available: false } });
  });
  await page.goto("/onboarding");
  await completeBusinessStep(page);
  await page.locator("#storeName").fill("Taken Store");
  await expect(page.locator(".onboarding-slug-status")).toContainText("already taken");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#slug")).toBeVisible();
  await expect(page.locator("#slug-error")).toContainText("already taken");
  await expect(page.locator("#whatsappNumber")).toHaveCount(0);
  await expect(page.locator("#storeName")).toHaveValue("Taken Store");
});

test("a slug network error is explicit and can be retried without losing values", async ({ page }) => {
  let attempts = 0;
  await mockOnboardingApi(page, async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await fulfillJson(route, { ok: false, code: "network", message: "Offline" }, 503);
      return;
    }
    await fulfillJson(route, { ok: true, data: { slug: "retry-store", available: true } });
  });
  await page.goto("/onboarding");
  await completeBusinessStep(page);
  await page.locator("#storeName").fill("Retry Store");
  await expect(page.locator(".onboarding-slug-status")).toContainText("couldn't be checked");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#slug-error")).toContainText("couldn't be checked");
  await page.getByRole("button", { name: "Retry availability check" }).click();
  await expect(page.locator(".onboarding-slug-status")).toContainText("Availability confirmed");
  await page.locator(".onboarding-actions button[type=submit]").click();
  await expect(page.locator("#whatsappNumber")).toBeVisible();
  expect(attempts).toBe(2);
});

test("login uses the account resolver destination instead of the client next hint", async ({ page }) => {
  await page.route("**/api/auth/login", async (route) => {
    await fulfillJson(route, { ok: true, data: { destination: "/dashboard" } });
  });
  await page.goto("/login?next=/onboarding/payment");
  await page.locator("#email").fill("seller@example.com");
  await page.locator("#password").fill("seller123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("login does not fall back to client next when the resolver destination is unsafe", async ({ page }) => {
  await page.route("**/api/auth/login", async (route) => {
    await fulfillJson(route, { ok: true, data: { destination: "https://evil.example/phish" } });
  });
  await page.goto("/login?next=/onboarding/payment");
  await page.locator("#email").fill("seller@example.com");
  await page.locator("#password").fill("seller123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByText(/account destination could not be determined/)).toBeVisible();
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("forgot-password and recovery do not claim success from an incomplete response", async ({ page }) => {
  await page.route("**/api/auth/forgot-password", async (route) => {
    await fulfillJson(route, { ok: true, data: {} });
  });
  await page.goto("/forgot-password");
  await page.locator("#email").fill("seller@example.com");
  await page.getByRole("button", { name: "Send reset instructions" }).click();
  await expect(page.getByText(/reset request was not confirmed/)).toBeVisible();
  await expect(page.getByText("If an account exists for this email, reset instructions will be sent.", { exact: true })).toHaveCount(0);

  await page.route("**/api/auth/recovery-status", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "valid" } });
  });
  await page.route("**/api/auth/reset-password", async (route) => {
    await fulfillJson(route, { ok: true, data: {} });
  });
  await page.goto("/reset-password");
  await expect(page.locator("#password")).toBeVisible();
  await page.locator("#password").fill("seller123");
  await page.locator("#confirmPassword").fill("seller123");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText(/password update was not confirmed/)).toBeVisible();
  await expect(page.getByText("Password updated", { exact: true })).toHaveCount(0);
});

test("verification resend requires an explicit accepted response", async ({ page }) => {
  await page.route("**/api/auth/verification-status", async (route) => {
    await fulfillJson(route, { ok: true, data: { status: "pending" } });
  });
  await page.route("**/api/auth/resend-verification", async (route) => {
    await fulfillJson(route, { ok: true, data: {} });
  });
  await page.goto("/verify-email");
  await page.locator("#verify-email").fill("seller@example.com");
  await page.getByRole("button", { name: "Resend verification link" }).click();
  await expect(page.getByText(/resend request was not confirmed/)).toBeVisible();
  await expect(page.getByText(/Resend request accepted/)).toHaveCount(0);
});
