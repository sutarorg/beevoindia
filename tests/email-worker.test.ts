import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { CONTACT_RECIPIENT } from "../lib/backend/email";
import { BackendError } from "../lib/backend/errors";
import { runEmailOutbox, type EmailFinishInput, type EmailOutboxClaim, type EmailOutboxStore } from "../lib/backend/email-worker";
import { POST } from "../app/api/jobs/email-outbox/route";

const outboxId = "00000000-0000-4000-8000-000000000003";
const contactId = "00000000-0000-4000-8000-000000000002";
const claimToken = "00000000-0000-4000-8000-000000000004";
const claim: EmailOutboxClaim = {
  id: outboxId,
  contact_id: contactId,
  recipient: CONTACT_RECIPIENT,
  idempotency_key: `contact-${contactId}`,
  claim_token: claimToken,
  attempts: 1,
};
const contact = { id: contactId, name: "Test Sender", email: "sender@example.com", subject: "General question", message: "A sufficiently detailed support message." };

function storeWith(overrides: Partial<EmailOutboxStore> = {}): EmailOutboxStore {
  return {
    claim: async () => [claim],
    loadContact: async () => contact,
    finish: async () => ({ ok: true }),
    ...overrides,
  };
}

test("email outbox accepts a provider response with a stable idempotency scope", async () => {
  let sentKey = "";
  const finished: EmailFinishInput[] = [];
  const result = await runEmailOutbox(storeWith({
    finish: async (input) => {
      finished.push(input);
      return { ok: true };
    },
  }), {
    sendContact: async (_input, key) => {
      sentKey = key;
      return { providerMessageId: "re_test_123", accepted: true };
    },
  }, 1);
  assert.deepEqual(result, { ok: true, processed: 1, accepted: 1, failed: 0, skipped: 0 });
  assert.equal(sentKey, outboxId);
  assert.equal(finished[0]?.status, "accepted");
  assert.equal(finished[0]?.providerMessageId, "re_test_123");
  assert.equal(finished[0]?.claimToken, claimToken);
  assert.equal("message" in (finished[0] ?? {}), false);
});

test("email outbox records a safe retryable provider failure without leaking diagnostics", async () => {
  const finished: EmailFinishInput[] = [];
  const result = await runEmailOutbox(storeWith({
    finish: async (input) => {
      finished.push(input);
      return { ok: true };
    },
  }), {
    sendContact: async () => { throw new BackendError("service_unavailable", "raw provider secret and sender PII"); },
  }, 1);
  assert.equal(result.failed, 1);
  assert.equal(finished[0]?.status, "failed");
  assert.equal(finished[0]?.retryable, true);
  assert.match(String(finished[0]?.safeError), /could not be reached/);
  assert.doesNotMatch(JSON.stringify(result), /raw provider|sender PII/);
});

test("email outbox does not overwrite a newer worker claim", async () => {
  const result = await runEmailOutbox(storeWith({
    finish: async () => ({ ok: false, error: "lease_lost" }),
  }), {
    sendContact: async () => ({ providerMessageId: "re_test_123", accepted: true }),
  }, 1);
  assert.deepEqual(result, { ok: true, processed: 1, accepted: 0, failed: 0, skipped: 1 });
});

test("email worker route rejects an invalid secret before contacting providers", async () => {
  const keys = [
    "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY",
    "RESEND_API_KEY", "RESEND_FROM_EMAIL", "EMAIL_WORKER_SECRET",
  ] as const;
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  process.env.RESEND_API_KEY = "test-resend-key";
  process.env.RESEND_FROM_EMAIL = "support@example.com";
  process.env.EMAIL_WORKER_SECRET = "a".repeat(32);
  try {
    const request = new NextRequest("http://test.local/api/jobs/email-outbox", {
      method: "POST",
      headers: { "x-email-worker-key": "wrong" },
    });
    const response = await POST(request);
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "unauthorized");
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  } finally {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
