import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { hasValidCronSecret } from "@/lib/backend/cron-auth";
import { BackendError } from "@/lib/backend/errors";
import { processInventoryExpiry } from "@/lib/backend/inventory-worker";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET || !hasSupabaseConfig() || !hasSupabaseServiceRole()) return notConfigured();
  if (!hasValidCronSecret(request)) return apiError(new BackendError("unauthorized", "The job credentials are missing or invalid."));
  try { return apiData(await processInventoryExpiry()); } catch (error) { return apiError(error); }
}
