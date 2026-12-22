import { hasResendConfig } from "./config";
import { CONTACT_RECIPIENT, EmailGateway, type ContactEmailInput } from "./email";
import { BackendError } from "./errors";
import { createAdminClient, type DbClient } from "./supabase";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER_ID_PATTERN = /^[A-Za-z0-9_-]{1,200}$/;

export type EmailOutboxClaim = {
  id: string;
  contact_id: string;
  recipient: string;
  idempotency_key: string;
  claim_token: string;
  attempts: number;
};

export type EmailFinishInput = {
  outboxId: string;
  claimToken: string;
  status: "accepted" | "failed" | "queued";
  providerMessageId: string | null;
  safeError: string | null;
  retryable: boolean;
};

export type EmailOutboxStore = {
  claim(limit: number): Promise<EmailOutboxClaim[]>;
  loadContact(id: string): Promise<ContactEmailInput | null>;
  finish(input: EmailFinishInput): Promise<{ ok: boolean; error?: string }>;
};

export type EmailSender = {
  sendContact(input: ContactEmailInput, idempotencyKey: string): Promise<{ providerMessageId: string; accepted: true }>;
};

export type EmailWorkerResult = {
  ok: true;
  processed: number;
  accepted: number;
  failed: number;
  skipped: number;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function uuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

function parseClaim(value: unknown): EmailOutboxClaim | null {
  const row = record(value);
  if (!row || !uuid(row.id) || !uuid(row.contact_id) || !uuid(row.claim_token)
    || typeof row.recipient !== "string" || typeof row.idempotency_key !== "string"
    || typeof row.attempts !== "number" || !Number.isSafeInteger(row.attempts) || row.attempts < 1) return null;
  return {
    id: row.id,
    contact_id: row.contact_id,
    recipient: row.recipient,
    idempotency_key: row.idempotency_key,
    claim_token: row.claim_token,
    attempts: row.attempts,
  };
}

function safeError(error: unknown): { message: string; retryable: boolean } {
  if (error instanceof BackendError) {
    if (error.code === "not_configured") return { message: "Email provider is not configured; retry later.", retryable: true };
    if (error.code === "unauthorized" || error.code === "forbidden") return { message: "Email provider authorization needs review; retry later.", retryable: true };
    if (error.code === "invalid_request") return { message: "Email provider rejected the durable message; manual review is required.", retryable: false };
  }
  return { message: "Email provider could not be reached; retry later.", retryable: true };
}

/**
 * Run one bounded outbox batch. This function deliberately returns counts, not
 * contact bodies, recipient addresses, provider responses, or raw errors.
 * The stable outbox id is the provider idempotency scope, so a retry after an
 * ambiguous acceptance cannot intentionally send a second contact email.
 */
export async function runEmailOutbox(store: EmailOutboxStore, sender: EmailSender, limit = 10): Promise<EmailWorkerResult> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new BackendError("invalid_request", "The email batch size must be between 1 and 50.");
  const claims = await store.claim(limit);
  let accepted = 0;
  let failed = 0;
  let skipped = 0;

  for (const value of claims) {
    const claim = parseClaim(value);
    if (!claim) {
      skipped += 1;
      continue;
    }
    const finish = async (input: Omit<EmailFinishInput, "outboxId" | "claimToken">) => store.finish({
      ...input,
      outboxId: claim.id,
      claimToken: claim.claim_token,
    });

    if (claim.recipient !== CONTACT_RECIPIENT) {
      const result = await finish({ status: "failed", providerMessageId: null, safeError: "The durable recipient is not approved.", retryable: false });
      if (result.ok) failed += 1; else skipped += 1;
      continue;
    }

    const contact = await store.loadContact(claim.contact_id);
    if (!contact || contact.id !== claim.contact_id) {
      const result = await finish({ status: "failed", providerMessageId: null, safeError: "The durable contact record is incomplete.", retryable: false });
      if (result.ok) failed += 1; else skipped += 1;
      continue;
    }

    let delivery: Awaited<ReturnType<EmailSender["sendContact"]>>;
    try {
      delivery = await sender.sendContact(contact, claim.id);
    } catch (error) {
      const failure = safeError(error);
      const result = await finish({ status: "failed", providerMessageId: null, safeError: failure.message, retryable: failure.retryable });
      if (result.ok) failed += 1; else skipped += 1;
      continue;
    }

    if (!delivery.accepted || typeof delivery.providerMessageId !== "string" || !PROVIDER_ID_PATTERN.test(delivery.providerMessageId)) {
      const result = await finish({
        status: "failed",
        providerMessageId: null,
        safeError: "Email provider returned an incomplete acceptance; retry with the same idempotency key.",
        retryable: true,
      });
      if (result.ok) failed += 1; else skipped += 1;
      continue;
    }

    const result = await finish({ status: "accepted", providerMessageId: delivery.providerMessageId, safeError: null, retryable: false });
    if (!result.ok) {
      // A lease loss means another worker owns the row. Do not overwrite its
      // state; the stable provider key makes a repeated acceptance safe.
      if (result.error === "lease_lost" || result.error === "conflict") skipped += 1;
      else throw new BackendError("service_unavailable", "The email delivery result could not be saved.");
    } else {
      accepted += 1;
    }
  }
  return { ok: true, processed: claims.length, accepted, failed, skipped };
}

function supabaseStore(client: DbClient): EmailOutboxStore {
  return {
    async claim(limit) {
      const { data, error } = await client.rpc("beevo_claim_email_outbox", { p_limit: limit });
      if (error) throw new BackendError("service_unavailable", "The email outbox could not be claimed.", { cause: error });
      if (!Array.isArray(data)) throw new BackendError("service_unavailable", "The email outbox claim was incomplete.");
      const claims = data.map(parseClaim);
      if (claims.some((claim) => claim === null)) throw new BackendError("service_unavailable", "The email outbox claim contained an invalid row.");
      return claims as EmailOutboxClaim[];
    },
    async loadContact(id) {
      const { data, error } = await client.from("contact_messages").select("id,name,email,subject,message").eq("id", id).maybeSingle();
      if (error) throw new BackendError("service_unavailable", "The durable contact could not be loaded.", { cause: error });
      const row = record(data);
      if (!row) return null;
      if (row.id !== id || typeof row.name !== "string" || typeof row.email !== "string" || typeof row.subject !== "string" || typeof row.message !== "string") {
        throw new BackendError("service_unavailable", "The durable contact contained an invalid row.");
      }
      return { id, name: row.name, email: row.email, subject: row.subject, message: row.message };
    },
    async finish(input) {
      const { data, error } = await client.rpc("beevo_finish_email_claim", {
        p_outbox_id: input.outboxId,
        p_claim_token: input.claimToken,
        p_status: input.status,
        p_provider_message_id: input.providerMessageId,
        p_safe_error: input.safeError,
        p_retryable: input.retryable,
      });
      if (error) throw new BackendError("service_unavailable", "The email delivery result could not be saved.", { cause: error });
      const result = record(data);
      if (!result || typeof result.ok !== "boolean") throw new BackendError("service_unavailable", "The email delivery result was incomplete.");
      return { ok: result.ok, error: typeof result.error === "string" ? result.error : undefined };
    },
  };
}

export async function processEmailOutbox(options: { client?: DbClient; sender?: EmailSender; limit?: number } = {}): Promise<EmailWorkerResult> {
  if (!options.sender && !hasResendConfig()) throw new BackendError("not_configured", "Transactional email is not connected yet.");
  const client = options.client ?? createAdminClient();
  const sender = options.sender ?? new EmailGateway();
  return runEmailOutbox(supabaseStore(client), sender, options.limit ?? 10);
}
