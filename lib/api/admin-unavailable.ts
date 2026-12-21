import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

/** Prompt 6 replaces this boundary with verified, least-privilege admin handlers. */
export function adminApiUnavailable() {
  const correlationId = randomUUID();
  return NextResponse.json(
    {
      ok: false,
      code: "not_configured",
      message: "The secure admin service is not connected yet. No admin data was loaded and no change was made.",
      correlationId,
    },
    { status: 503, headers: { "Cache-Control": "no-store", "X-Request-Id": correlationId } },
  );
}
