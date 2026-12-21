import { NextResponse, type NextRequest } from "next/server";
import { safeInternalNext } from "@/lib/auth/safe-next";
import { hasSupabaseConfig } from "@/lib/backend/config";
import { exchangeAuthCallback } from "@/lib/backend/auth-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (hasSupabaseConfig()) {
    try {
      return await exchangeAuthCallback(request);
    } catch {
      const params = request.nextUrl.searchParams;
      const isRecovery = params.get("type") === "recovery";
      const next = safeInternalNext(params.get("next"), isRecovery ? "/login" : "/onboarding", request.nextUrl.origin);
      const destination = new URL(isRecovery ? "/reset-password" : "/verify-email", request.url);
      destination.searchParams.set("state", "invalid");
      destination.searchParams.set("next", next);
      const response = NextResponse.redirect(destination, 303);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
  }
  // Disconnected boundary retained for honest local/frontend QA. Credentials
  // are never forwarded or logged in either configuration.
  const params = request.nextUrl.searchParams;
  const isRecovery = params.get("type") === "recovery";
  const hasCredential = Boolean(params.get("code") || params.get("token_hash"));
  const state = params.get("error") ? "invalid" : hasCredential ? "unavailable" : "missing";
  const fallback = isRecovery ? "/login" : "/onboarding";
  const next = safeInternalNext(params.get("next"), fallback, request.nextUrl.origin);
  const destination = new URL(isRecovery ? "/reset-password" : "/verify-email", request.url);
  destination.searchParams.set("state", state);
  destination.searchParams.set("next", next);
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
