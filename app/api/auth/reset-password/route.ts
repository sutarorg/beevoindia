import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { resetPassword } from "@/lib/backend/auth-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";
import { clearRecoveryCookie } from "@/lib/backend/auth-service";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try {
    const response = apiData(await resetPassword(request));
    return clearRecoveryCookie(response);
  } catch (error) { return apiError(error); }
}
