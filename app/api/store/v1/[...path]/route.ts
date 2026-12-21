import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { createCheckoutIntent, getOrderConfirmation, trackOrder } from "@/lib/backend/order-service";
import { getServerStore } from "@/lib/backend/store-service";
import { apiData, apiError, jsonBody, notConfigured } from "@/lib/backend/responses";
import { BackendError } from "@/lib/backend/errors";
import { checkRateLimit, requestIdentifier } from "@/lib/backend/rate-limit";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

function methodNotAllowed(allow: string) {
  return NextResponse.json(
    { ok: false, code: "invalid_request", message: "This store endpoint does not support that method." },
    { status: 405, headers: { Allow: allow, "Cache-Control": "no-store" } },
  );
}

function notFound() {
  return apiError(new BackendError("not_found", "The requested store endpoint was not found."), "The requested store endpoint was not found.");
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) return notConfigured();
  const { path } = await context.params;
  if (path.length < 3 || path[0] !== "stores") return notFound();
  const storeSlug = path[1];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(storeSlug)) return notFound();
  try {
    if (path.length === 3 && path[2] === "checkout-intents") {
      return apiData(await createCheckoutIntent(storeSlug, await jsonBody(request), request.headers.get("idempotency-key")), 201);
    }
    if (path.length === 4 && path[2] === "orders" && (path[3] === "confirmation" || path[3] === "track")) {
      await checkRateLimit("order-lookup", requestIdentifier(request), 20, 300);
      const body = await jsonBody(request);
      const token = typeof body.accessToken === "string" ? body.accessToken : "";
      const reference = typeof body.reference === "string" ? body.reference : "";
      if (path[3] === "confirmation") return apiData(await getOrderConfirmation(storeSlug, reference, token));
      return apiData(await trackOrder(storeSlug, reference, token));
    }
    if (path.length === 5 && path[2] === "orders" && (path[4] === "confirmation" || path[4] === "track")) {
      await checkRateLimit("order-lookup", requestIdentifier(request), 20, 300);
      const body = await jsonBody(request);
      const token = typeof body.accessToken === "string" ? body.accessToken : "";
      if (path[4] === "confirmation") return apiData(await getOrderConfirmation(storeSlug, path[3], token));
      return apiData(await trackOrder(storeSlug, path[3], token));
    }
    return notFound();
  } catch (error) {
    return apiError(error);
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) return notConfigured();
  const { path } = await context.params;
  if (path[0] !== "stores" || !path[1] || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path[1])) return notFound();
  const storeSlug = path[1];
  try {
    if (path[2] === "orders") {
      // Private confirmation/tracking tokens belong only in POST bodies. Do not
      // read or authorize credential-bearing query strings through this GET route.
      return methodNotAllowed("POST");
    }
    if (path.length !== 4 || path[2] !== "products") return notFound();
    const store = await getServerStore(storeSlug);
    const product = store?.products.find((candidate) => candidate.id === path[3] || candidate.slug === path[3]);
    if (!store || !product) return notFound();
    return apiData({ product });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT() {
  return methodNotAllowed("POST");
}

export async function PATCH() {
  return methodNotAllowed("POST");
}

export async function DELETE() {
  return methodNotAllowed("POST");
}
