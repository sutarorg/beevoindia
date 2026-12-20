import { NextResponse, type NextRequest } from "next/server";
import { safeInternalNext } from "@/lib/auth/safe-next";

/**
 * Prompt 6 exchanges the Supabase code/token_hash here. Until then this route
 * deliberately reports an unavailable/missing link and never forwards a token.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const isRecovery = params.get("type") === "recovery";
  const hasCredential = Boolean(params.get("code") || params.get("token_hash"));
  const state = params.get("error") ? "invalid" : hasCredential ? "unavailable" : "missing";
  const fallback = isRecovery ? "/login" : "/onboarding";
  const next = safeInternalNext(params.get("next"), fallback, request.nextUrl.origin);
  const destination = new URL(isRecovery ? "/reset-password" : "/verify-email", request.url);
  destination.searchParams.set("state", state);
  destination.searchParams.set("next", next);
  return NextResponse.redirect(destination, 303);
}
