import type { IntegrationFailureCode, IntegrationResult } from "@/lib/auth/contracts";
import { requestIntegration } from "@/lib/integrations/http";

/** All seller requests use same-origin credentials and no-store reads. */
export function sellerGet<T>(path: string, init: RequestInit = {}): Promise<IntegrationResult<T>> {
  return requestIntegration<T>(path, { ...init, cache: "no-store" });
}

export function sellerSend<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  idempotencyKey?: string,
): Promise<IntegrationResult<T>> {
  return requestIntegration<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
  });
}

const uploadKeys = new WeakMap<File, string>();

function uploadIdempotencyKey(file: File, explicit?: string): string {
  if (explicit) return explicit;
  const existing = uploadKeys.get(file);
  if (existing) return existing;
  const key = globalThis.crypto.randomUUID();
  uploadKeys.set(file, key);
  return key;
}

/** Media uses multipart form data; entered product data is never sent as a credential.
 * A selected File keeps the same key across retries, while a new selection gets a new key. */
export async function sellerUpload<T>(path: string, file: File, idempotencyKey?: string): Promise<IntegrationResult<T>> {
  try {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Idempotency-Key": uploadIdempotencyKey(file, idempotencyKey) },
      body: form,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return { ok: false, code: "invalid_response", message: "The media service returned an unreadable response. Your entries are preserved." };
    }
    const body = payload as { ok?: unknown; code?: unknown; message?: unknown; data?: unknown };
    if (typeof body.ok !== "boolean") {
      return { ok: false, code: "invalid_response", message: "The media service returned an invalid response. Your entries are preserved." };
    }
    if (!response.ok || body.ok === false) {
      const code = typeof body.code === "string" ? body.code : "service_unavailable";
      return {
        ok: false,
        code: code as IntegrationFailureCode,
        message: typeof body.message === "string" ? body.message : "Media could not be uploaded. Your entries are preserved.",
      };
    }
    if (body.data === null || typeof body.data !== "object") {
      return { ok: false, code: "invalid_response", message: "The media service returned an incomplete confirmation. Your entries are preserved." };
    }
    return { ok: true, data: body.data as T };
  } catch {
    return { ok: false, code: "network", message: "The media service could not be reached. Your entries are preserved; try again." };
  }
}
