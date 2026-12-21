import type { NextRequest } from "next/server";
import { hasRazorpayWebhookSecret, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { handleSubscriptionWebhook } from "@/lib/backend/payment-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole() || !hasRazorpayWebhookSecret()) return notConfigured();
  try { return apiData(await handleSubscriptionWebhook(request)); } catch (error) { return apiError(error); }
}
