import { NextResponse } from "next/server";

/** Frontend-only boundary. Prompt 6 replaces this with verified durable handlers. */
function unavailable() {
  return NextResponse.json(
    {
      ok: false,
      code: "not_configured",
      message: "Customer order services are not connected yet. No order request was saved and no customer details were disclosed.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  return unavailable();
}

export async function POST() {
  return unavailable();
}

export async function PUT() {
  return unavailable();
}

export async function PATCH() {
  return unavailable();
}

export async function DELETE() {
  return unavailable();
}
