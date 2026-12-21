import { Resend } from "resend";
import { hasResendConfig } from "./config";
import { BackendError } from "./errors";

// This recipient is intentionally server-owned. No request field can redirect it.
export const CONTACT_RECIPIENT = "tejassutar.business@gmail.com";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

export type ContactEmailInput = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
};

export class EmailGateway {
  private readonly client: Resend;
  private readonly from: string;

  constructor() {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!hasResendConfig() || !key || !from) {
      throw new BackendError("not_configured", "Transactional email is not connected yet.");
    }
    this.client = new Resend(key);
    this.from = from;
  }

  async sendContact(input: ContactEmailInput, idempotencyKey: string) {
    const subject = `BEEVO contact: ${input.subject}`.slice(0, 180);
    const text = [
      `Contact message ${input.id}`,
      `From: ${input.name} <${input.email}>`,
      `Category: ${input.subject}`,
      "",
      input.message,
    ].join("\n");
    const html = `<p><strong>Contact message ${escapeHtml(input.id)}</strong></p><p>From: ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;</p><p>Category: ${escapeHtml(input.subject)}</p><hr><p>${escapeHtml(input.message).replace(/\n/g, "<br>")}</p>`;
    try {
      const result = await this.client.emails.send({
        from: this.from,
        to: CONTACT_RECIPIENT,
        replyTo: input.email,
        subject,
        text,
        html,
      }, { idempotencyKey: `contact-${input.id}-${idempotencyKey}` });
      if (result.error || !result.data?.id) {
        throw new BackendError("service_unavailable", "The email provider did not accept the message. The durable outbox will retry safely.");
      }
      return { providerMessageId: result.data.id, accepted: true as const };
    } catch (error) {
      if (error instanceof BackendError) throw error;
      throw new BackendError("service_unavailable", "The email provider could not be reached. The durable outbox will retry safely.", { cause: error });
    }
  }
}
