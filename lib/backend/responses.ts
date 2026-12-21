import { NextResponse } from "next/server";
import { apiUnavailable } from "@/lib/api/unavailable";
import { asBackendError, BackendError, type BackendErrorCode } from "./errors";

export const NO_STORE = "no-store, max-age=0";

export function apiData<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, {
    status,
    headers: { "Cache-Control": NO_STORE, "X-Content-Type-Options": "nosniff" },
  });
}

export function apiError(error: unknown, fallbackMessage?: string) {
  const safe = asBackendError(error, fallbackMessage);
  return NextResponse.json(
    { ok: false, code: safe.code, message: safe.message, correlationId: safe.correlationId },
    {
      status: safe.status,
      headers: {
        "Cache-Control": NO_STORE,
        "X-Content-Type-Options": "nosniff",
        "X-Request-Id": safe.correlationId,
        ...(safe.retryAfter ? { "Retry-After": String(safe.retryAfter) } : {}),
      },
    },
  );
}

export function notConfigured() {
  return apiUnavailable();
}

export function invalidRequest(message = "Some details need to be checked. No change was made.") {
  return apiError(new BackendError("invalid_request", message));
}

export function errorCode(code: BackendErrorCode, message: string, status?: number) {
  return apiError(new BackendError(code, message, { status }));
}

export async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new BackendError("invalid_request", "Send a valid JSON request body.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BackendError("invalid_request", "The JSON request body must be an object.");
  }
  return value as Record<string, unknown>;
}
