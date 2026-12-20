import type { IntegrationFailureCode, IntegrationResult } from "@/lib/auth/contracts";

const failureCodes = new Set<IntegrationFailureCode>([
  "not_configured",
  "network",
  "invalid_response",
  "invalid_request",
  "unauthorized",
  "forbidden",
  "rate_limited",
  "invalid_credentials",
  "email_exists",
  "account_lookup_failed",
  "slug_taken",
  "invalid_link",
  "expired_link",
  "payment_failed",
  "payment_pending",
  "reconciliation_required",
  "service_unavailable",
]);

function failure(code: IntegrationFailureCode, message: string, retryAfter?: number): IntegrationResult<never> {
  return { ok: false, code, message, ...(retryAfter ? { retryAfter } : {}) };
}

/** A same-origin JSON boundary. Credentials and tokens are never placed in URLs. */
export async function requestIntegration<T>(
  path: string,
  init: RequestInit = {},
): Promise<IntegrationResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return failure("invalid_response", "The secure service returned an unreadable response. No change was confirmed.");
    }
    const body = payload as { ok?: unknown; code?: unknown; message?: unknown; data?: unknown; retryAfter?: unknown };
    if (typeof body.ok !== "boolean") {
      return failure("invalid_response", "The secure service returned an invalid response. No change was confirmed.");
    }
    if (!response.ok || body.ok === false) {
      const code = typeof body.code === "string" && failureCodes.has(body.code as IntegrationFailureCode)
        ? body.code as IntegrationFailureCode
        : "service_unavailable";
      const message = typeof body.message === "string"
        ? body.message
        : "The secure service is unavailable. No change was confirmed.";
      const retryAfter = typeof body.retryAfter === "number" ? body.retryAfter : undefined;
      return failure(code, message, retryAfter);
    }
    return { ok: true, data: body.data as T };
  } catch {
    return failure("network", "The secure service could not be reached. Your entries are preserved; try again.");
  }
}
