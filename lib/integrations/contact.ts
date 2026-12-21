import { requestIntegration } from "./http";

export type ContactMessage = {
  name: string;
  email: string;
  category: string;
  message: string;
};

export type ContactSubmissionResult =
  | { ok: true; accepted: true }
  | { ok: false; reason: "not_configured" | "rejected" | "network"; message: string };

function contactKey() {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `contact-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Persist through the same-origin server boundary; never claim provider delivery. */
export async function submitContactMessage(
  message: ContactMessage,
  idempotencyKey = contactKey(),
): Promise<ContactSubmissionResult> {
  const result = await requestIntegration<{ accepted: true }>("/api/contact", {
    method: "POST",
    body: JSON.stringify(message),
    headers: { "Idempotency-Key": idempotencyKey },
  });
  if (result.ok) return { ok: true, accepted: true };
  return {
    ok: false,
    reason: result.code === "not_configured" ? "not_configured" : result.code === "network" ? "network" : "rejected",
    message: result.message,
  };
}
