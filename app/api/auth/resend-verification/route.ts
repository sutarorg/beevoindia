import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { resendVerification } from "@/lib/backend/auth-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await resendVerification(request)); } catch (error) { return apiError(error); }
}
