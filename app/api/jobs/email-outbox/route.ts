import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { hasResendConfig, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { BackendError } from "@/lib/backend/errors";
import { hasValidCronSecret } from "@/lib/backend/cron-auth";
import { processEmailOutbox } from "@/lib/backend/email-worker";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const expected = process.env.EMAIL_WORKER_SECRET?.trim();
  const supplied = request.headers.get("x-email-worker-key")?.trim();
  if (!expected || expected.length < 32 || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

/** A scheduler calls this server-only endpoint with a secret header. It is not
 * a public contact endpoint and never accepts a recipient or message body. */
export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole() || !hasResendConfig() || (!process.env.EMAIL_WORKER_SECRET?.trim() && !process.env.CRON_SECRET)) return notConfigured();
  if (!authorized(request) && !hasValidCronSecret(request)) return apiError(new BackendError("unauthorized", "The email worker credentials are missing or invalid."));
  try {
    return apiData(await processEmailOutbox());
  } catch (error) {
    return apiError(error);
  }
}
