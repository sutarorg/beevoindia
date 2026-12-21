import { createHash } from "node:crypto";
import { BackendError } from "./errors";
import { createAdminClient } from "./supabase";

/**
 * Rate-limit limits and windows are server-owned. The RPC is service-role-only
 * so a browser cannot choose a larger limit or a different window.
 */
export async function checkRateLimit(purpose: string, identifier: string, limit = 5, windowSeconds = 300) {
  const key = createHash("sha256").update(`${purpose}:${identifier}`).digest("hex");
  const client = createAdminClient();
  const { data, error } = await client.rpc("beevo_check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw new BackendError("service_unavailable", "The secure rate limiter is unavailable.", { cause: error });
  const result = data as { allowed?: boolean; retry_after?: number } | null;
  if (!result || typeof result.allowed !== "boolean") throw new BackendError("service_unavailable", "The secure rate limiter returned an invalid result.");
  if (!result.allowed) throw new BackendError("rate_limited", "Too many attempts. Wait before trying again.", { retryAfter: result.retry_after ?? 60, status: 429 });
  return result;
}

export function requestIdentifier(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}
