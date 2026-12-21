import type {
  AdminFailure,
  AdminFailureCode,
  AdminLoginInput,
  AdminLoginResult,
  AdminResult,
} from "./contracts";

const failureCodes = new Set<AdminFailureCode>([
  "not_configured",
  "network",
  "invalid_response",
  "invalid_request",
  "unauthorized",
  "forbidden",
  "invalid_credentials",
  "unverified",
  "not_registered",
  "disabled",
  "registry_unavailable",
  "rate_limited",
  "service_unavailable",
]);

function failure(code: AdminFailureCode, message: string, correlationId?: string): AdminFailure {
  return { ok: false, code, message, ...(correlationId ? { correlationId } : {}) };
}

export function adminErrorMessage(code: AdminFailureCode) {
  const messages: Record<AdminFailureCode, string> = {
    not_configured: "The secure admin service is not connected yet. No admin data was loaded and no change was made.",
    network: "The secure admin service could not be reached. Your entries are preserved; try again.",
    invalid_response: "The admin service returned an incomplete or unsafe response. No change was confirmed.",
    invalid_request: "Some details need to be checked. Your entries are preserved.",
    unauthorized: "Your admin session is not authorized. Return to admin login and try again.",
    forbidden: "Your account does not have permission for this admin action. No change was made.",
    invalid_credentials: "We couldn't log you in. Check your email and password and try again.",
    unverified: "We couldn't log you in. Check your details and try again.",
    not_registered: "We couldn't log you in. Check your details and try again.",
    disabled: "We couldn't log you in. Check your details and try again.",
    registry_unavailable: "The admin registry could not be checked. No access or change was confirmed; try again.",
    rate_limited: "Too many attempts. Wait before trying again; your entries are preserved.",
    service_unavailable: "The admin service is temporarily unavailable. No change was made; try again.",
  };
  return messages[code];
}

function correlationId(value: unknown): string | undefined {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,160}$/.test(value) ? value : undefined;
}

/** Same-origin admin transport. Server messages are never rendered as raw diagnostics. */
export async function adminRequest<T>(
  path: string,
  init: RequestInit = {},
  parse?: (value: unknown) => T | null,
): Promise<AdminResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    const payload: unknown = await response.json().catch(() => null);
    const body = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : null;
    const requestId = correlationId(body?.correlationId) ?? correlationId(body?.requestId) ?? correlationId(response.headers.get("x-request-id") ?? undefined);
    if (!body || typeof body.ok !== "boolean") return failure("invalid_response", adminErrorMessage("invalid_response"), requestId);
    if (!response.ok || body.ok === false) {
      const code = typeof body.code === "string" && failureCodes.has(body.code as AdminFailureCode) ? body.code as AdminFailureCode : "service_unavailable";
      return failure(code, adminErrorMessage(code), requestId);
    }
    const data = parse ? parse(body.data) : body.data;
    if (data === null || data === undefined || (parse && data === null)) return failure("invalid_response", adminErrorMessage("invalid_response"), requestId);
    return { ok: true, data: data as T };
  } catch {
    return failure("network", adminErrorMessage("network"));
  }
}

export function adminGet<T>(path: string, init: RequestInit = {}, parse?: (value: unknown) => T | null) {
  return adminRequest<T>(path, { ...init, cache: "no-store" }, parse);
}

export function adminSend<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  idempotencyKey?: string,
  parse?: (value: unknown) => T | null,
) {
  return adminRequest<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
  }, parse);
}

export function adminLogin(input: AdminLoginInput) {
  return adminRequest<AdminLoginResult>("/api/admin/login", {
    method: "POST",
    body: JSON.stringify(input),
  }, (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const destination = (value as Record<string, unknown>).destination;
    return typeof destination === "string" && destination.length > 0 && destination.length <= 2048 ? { destination } : null;
  });
}
