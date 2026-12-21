import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { checkStoreSlug } from "@/lib/backend/onboarding-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await checkStoreSlug(request.nextUrl.searchParams.get("slug"))); } catch (error) { return apiError(error); }
}
