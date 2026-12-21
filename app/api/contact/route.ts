import type { NextRequest } from "next/server";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { submitContact } from "@/lib/backend/contact-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) return notConfigured();
  try { return apiData(await submitContact(request), 201); } catch (error) { return apiError(error); }
}
