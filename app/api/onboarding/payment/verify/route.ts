import type { NextRequest } from "next/server";
import { hasRazorpayConfig, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { verifySubscriptionPayment } from "@/lib/backend/payment-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole() || !hasRazorpayConfig()) return notConfigured();
  try { return apiData(await verifySubscriptionPayment(request)); } catch (error) { return apiError(error); }
}
