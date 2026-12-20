export type ContactMessage = {
  name: string;
  email: string;
  category: string;
  message: string;
};

export type ContactSubmissionResult =
  | { ok: true; accepted: true }
  | { ok: false; reason: "not_configured" | "rejected" | "network"; message: string };

/**
 * Typed boundary for Prompt 6. This frontend phase deliberately does not
 * persist a message or claim durable acceptance without a server response.
 */
export async function submitContactMessage(
  message: ContactMessage,
): Promise<ContactSubmissionResult> {
  void message;
  return {
    ok: false,
    reason: "not_configured",
    message:
      "The secure contact form is not connected yet. Your message has not been sent. Please use the email link and keep a copy for your records.",
  };
}
