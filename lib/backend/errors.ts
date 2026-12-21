export type BackendErrorCode =
  | "not_configured"
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "not_registered"
  | "disabled"
  | "registry_unavailable"
  | "not_found"
  | "rate_limited"
  | "invalid_credentials"
  | "account_lookup_failed"
  | "email_exists"
  | "unverified"
  | "slug_taken"
  | "conflict"
  | "payment_failed"
  | "payment_pending"
  | "reconciliation_required"
  | "invalid_link"
  | "expired_link"
  | "service_unavailable";

/** A safe, deliberately small error contract shared by route handlers. */
export class BackendError extends Error {
  readonly code: BackendErrorCode;
  readonly status: number;
  readonly retryAfter?: number;
  readonly correlationId: string;

  constructor(
    code: BackendErrorCode,
    message: string,
    options: { status?: number; retryAfter?: number; correlationId?: string; cause?: unknown } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "BackendError";
    this.code = code;
    this.status = options.status ?? statusForCode(code);
    this.retryAfter = options.retryAfter;
    this.correlationId = options.correlationId ?? crypto.randomUUID();
  }
}

export function statusForCode(code: BackendErrorCode): number {
  switch (code) {
    case "not_configured":
    case "service_unavailable":
    case "account_lookup_failed":
      return 503;
    case "invalid_request":
      return 400;
    case "unauthorized":
    case "invalid_credentials":
    case "invalid_link":
    case "expired_link":
      return 401;
    case "forbidden":
    case "unverified":
    case "not_registered":
    case "disabled":
      return 403;
    case "registry_unavailable":
      return 503;
    case "not_found":
      return 404;
    case "rate_limited":
      return 429;
    case "conflict":
    case "slug_taken":
    case "email_exists":
      return 409;
    case "payment_failed":
      return 402;
    case "payment_pending":
    case "reconciliation_required":
      return 409;
    default:
      return 500;
  }
}

export function asBackendError(error: unknown, fallbackMessage = "The secure service could not complete the request."): BackendError {
  if (error instanceof BackendError) return error;
  return new BackendError("service_unavailable", fallbackMessage, { cause: error });
}
