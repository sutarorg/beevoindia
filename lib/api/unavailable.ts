import { NextResponse } from "next/server";

/** Prompt 6 replaces these boundaries with verified Supabase/Razorpay handlers. */
export function apiUnavailable() {
  return NextResponse.json(
    {
      ok: false,
      code: "not_configured",
      message: "This secure service is not connected yet. No account, store, or payment change was made.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
