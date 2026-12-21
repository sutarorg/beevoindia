import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { submitOnboarding } from "@/lib/backend/onboarding-service";
import { apiData, apiError, jsonBody, notConfigured } from "@/lib/backend/responses";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await submitOnboarding(await jsonBody(request))); } catch (error) { return apiError(error); }
}
