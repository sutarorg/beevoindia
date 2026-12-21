import type { NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { forgotPassword } from "@/lib/backend/auth-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await forgotPassword(request)); } catch (error) { return apiError(error); }
}
