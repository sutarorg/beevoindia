import { expect, test } from "@playwright/test";

const getEndpoints = [
  "/api/auth/recovery-status",
  "/api/auth/verification-status",
  "/api/onboarding/draft",
  "/api/onboarding/slug?slug=example-store",
  "/api/onboarding/payment/status?orderId=order_test",
];

const putEndpoints = ["/api/onboarding/draft"];

const postEndpoints = [
  "/api/contact",
  "/api/auth/signup",
  "/api/auth/login",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/resend-verification",
  "/api/onboarding/submit",
  "/api/onboarding/payment/order",
  "/api/onboarding/payment/verify",
];

test("disconnected same-origin APIs return explicit unavailable responses", async ({ request }) => {
  for (const endpoint of getEndpoints) {
    const response = await request.get(endpoint);
    expect(response.status(), endpoint).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "not_configured" });
  }
  for (const endpoint of postEndpoints) {
    const response = await request.post(endpoint, { data: {} });
    expect(response.status(), endpoint).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "not_configured" });
  }
  for (const endpoint of putEndpoints) {
    const response = await request.put(endpoint, { data: {} });
    expect(response.status(), endpoint).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toMatchObject({ ok: false, code: "not_configured" });
  }
});

test("auth callback redirects safely without forwarding credentials", async ({ request }) => {
  const verification = await request.get("/auth/callback?code=verification-secret&next=https://evil.example/phish", { maxRedirects: 0 });
  expect(verification.status()).toBe(303);
  const verificationLocation = new URL(verification.headers().location, "http://127.0.0.1:3000");
  expect(verificationLocation.pathname).toBe("/verify-email");
  expect(verificationLocation.searchParams.get("state")).toBe("unavailable");
  expect(verificationLocation.searchParams.get("next")).toBe("/onboarding");
  expect(verificationLocation.toString()).not.toContain("test-only");

  const recovery = await request.get("/auth/callback?type=recovery&token_hash=recovery-secret&next=https://evil.example/phish", { maxRedirects: 0 });
  expect(recovery.status()).toBe(303);
  const recoveryLocation = new URL(recovery.headers().location, "http://127.0.0.1:3000");
  expect(recoveryLocation.pathname).toBe("/reset-password");
  expect(recoveryLocation.searchParams.get("state")).toBe("unavailable");
  expect(recoveryLocation.searchParams.get("next")).toBe("/login");
  expect(recoveryLocation.toString()).not.toContain("recovery-secret");
});
