import { hasSupabaseConfig } from "@/lib/backend/config";
import { verificationStatus } from "@/lib/backend/auth-service";
import { apiData, apiError, notConfigured } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasSupabaseConfig()) return notConfigured();
  try { return apiData(await verificationStatus()); } catch (error) { return apiError(error); }
}
