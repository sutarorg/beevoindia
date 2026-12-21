import { NextResponse, type NextRequest } from "next/server";
import { hasR2Config, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { BackendError } from "@/lib/backend/errors";
import { getAuthorizedMediaDownload } from "@/lib/backend/media-service";
import { apiError } from "@/lib/backend/responses";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole() || !hasR2Config()) {
    return apiError(new BackendError("not_configured", "Private media delivery is not connected yet."));
  }
  try {
    const download = await getAuthorizedMediaDownload(id);
    return new NextResponse(new Uint8Array(download.body), {
      status: 200,
      headers: {
        "Content-Type": download.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST() {
  return apiError(new BackendError("invalid_request", "Media delivery only supports GET.", { status: 405 }));
}
