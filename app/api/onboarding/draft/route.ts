import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { getOnboardingDraft, saveOnboardingDraft } from "@/lib/backend/onboarding-service";
import { apiData, apiError, jsonBody, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await getOnboardingDraft()); } catch (error) { return apiError(error); }
}

export async function PUT(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await saveOnboardingDraft(await jsonBody(request))); } catch (error) { return apiError(error); }
}
