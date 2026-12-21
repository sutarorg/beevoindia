import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { BackendError } from "./errors";
import { payloadHash, validIdempotencyKey } from "./crypto";
import { checkRateLimit, requestIdentifier } from "./rate-limit";
import { createAdminClient } from "./supabase";
import { record, text } from "./validation";

const CATEGORIES = new Set(["General question", "Account & signup", "Plans & payments", "Store & orders", "Privacy & legal"]);

export async function submitContact(request: NextRequest) {
  const body = record(await request.json().catch(() => null));
  const name = text(body.name, "Name", 120, true);
  const email = text(body.email, "Email", 254, true).toLowerCase();
  const category = text(body.category ?? body.subject, "Category", 80, true);
  const message = text(body.message, "Message", 3000, true);
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !CATEGORIES.has(category) || message.length < 20) {
    throw new BackendError("invalid_request", "Check the contact details. Your message has not been accepted.");
  }
  const suppliedKey = request.headers.get("idempotency-key");
  if (suppliedKey !== null && !validIdempotencyKey(suppliedKey)) throw new BackendError("invalid_request", "A valid Idempotency-Key header is required.");
  const key = suppliedKey ?? randomUUID();
  await checkRateLimit("contact", requestIdentifier(request), 5, 3600);
  const client = createAdminClient();
  const { data, error } = await client.rpc("beevo_submit_contact", {
    p_name: name,
    p_email: email,
    p_subject: category,
    p_message: message,
    p_idempotency_key: key,
    p_request_hash: payloadHash({ name, email, category, message }),
  });
  if (error) throw new BackendError("service_unavailable", "The contact message could not be saved. Please try again.", { cause: error });
  const result = data as { ok?: boolean; error?: string; message?: string; email_delivery?: string } | null;
  if (!result?.ok) {
    if (result?.error === "conflict") throw new BackendError("conflict", "This contact key was already used with different details.");
    throw new BackendError("invalid_request", result?.message || "The contact message could not be accepted.");
  }
  const delivery = result.email_delivery;
  if (!["not_queued", "queued", "processing", "accepted", "failed", "not_applicable"].includes(String(delivery))) {
    throw new BackendError("service_unavailable", "The contact response contained an invalid email state.");
  }
  return { accepted: true as const, emailDelivery: delivery as "not_queued" | "queued" | "processing" | "accepted" | "failed" | "not_applicable" };
}
