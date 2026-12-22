import assert from "node:assert/strict";
import test from "node:test";
import { hasValidCronSecret } from "../lib/backend/cron-auth";
import { POST as inventoryRoute } from "../app/api/jobs/inventory-expiry/route";

test("scheduler authentication rejects missing, short, malformed and wrong secrets", () => {
  const previous = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal(hasValidCronSecret(new Request("https://example.test")), false);
    process.env.CRON_SECRET = "short";
    assert.equal(hasValidCronSecret(new Request("https://example.test", { headers: { authorization: "Bearer short" } })), false);
    process.env.CRON_SECRET = "a".repeat(32);
    assert.equal(hasValidCronSecret(new Request("https://example.test", { headers: { authorization: `Bearer ${"b".repeat(32)}` } })), false);
    assert.equal(hasValidCronSecret(new Request("https://example.test", { headers: { authorization: `Bearer ${"a".repeat(32)}` } })), true);
    process.env.CRON_SECRET = ` ${"a".repeat(32)}`;
    assert.equal(hasValidCronSecret(new Request("https://example.test", { headers: { authorization: `Bearer ${"a".repeat(32)}` } })), false);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = previous;
  }
});

test("inventory job fails closed when disconnected", async () => {
  const response = await inventoryRoute(new Request("https://example.test/api/jobs/inventory-expiry", { method: "POST" }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "not_configured");
});

test("inventory job rejects an incorrect bearer token before connecting", async () => {
  const keys = ["CRON_SECRET", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    process.env.CRON_SECRET = "c".repeat(32);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.test";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
    const response = await inventoryRoute(new Request("https://example.test/api/jobs/inventory-expiry", {
      method: "POST", headers: { authorization: `Bearer ${"x".repeat(32)}` },
    }));
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "unauthorized");
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
    }
  }
});
