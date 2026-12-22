import assert from "node:assert/strict";
import test from "node:test";
import { BackendError } from "../lib/backend/errors";
import { webhookEventIdentity } from "../lib/backend/payment-service";

test("webhook dedup identity requires the provider header and agrees with the body", () => {
  assert.equal(webhookEventIdentity("evt_header-123", "evt_header-123"), "evt_header-123");
  assert.equal(webhookEventIdentity(" evt_header-123 ", undefined), "evt_header-123");
  for (const [header, body] of [
    [null, "evt_header-123"],
    ["", "evt_header-123"],
    ["bad header", "evt_header-123"],
    ["evt_header-123", "evt_different"],
    ["evt_header-123", 123],
  ] as const) {
    assert.throws(() => webhookEventIdentity(header, body), (error: unknown) => {
      assert.ok(error instanceof BackendError);
      assert.equal(error.code, "invalid_request");
      return true;
    });
  }
});
