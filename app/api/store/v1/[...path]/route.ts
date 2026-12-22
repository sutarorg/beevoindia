import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import {
  createCheckoutIntent,
  createOrderSession,
  exchangeOrderAccess,
  getOrderConfirmationBySession,
  trackOrderBySession,
  ORDER_SESSION_COOKIE_PREFIX,
  ORDER_SESSION_TTL_SECONDS,
  type IssuedOrderSession,
} from "@/lib/backend/order-service";
import { validAccessToken } from "@/lib/backend/crypto";
import { GENERIC_ORDER_LOOKUP_MESSAGE, ORDER_REFERENCE_PATTERN } from "@/lib/store/contracts";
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

function setOrderSessionCookie(response: NextResponse, storeSlug: string, session: IssuedOrderSession) {
  response.cookies.set({
    name: `${ORDER_SESSION_COOKIE_PREFIX}${storeSlug}_${session.reference}`,
    value: session.token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/api/store/v1/stores/${storeSlug}`,
    maxAge: ORDER_SESSION_TTL_SECONDS,
  });
  return response;
}

function sessionToken(request: NextRequest, storeSlug: string, reference: string) {
  if (!ORDER_REFERENCE_PATTERN.test(reference)) return null;
  const token = request.cookies.get(`${ORDER_SESSION_COOKIE_PREFIX}${storeSlug}_${reference}`)?.value;
  return validAccessToken(token) ? token : null;
}

async function lookupWithSession(request: NextRequest, storeSlug: string, reference: string, track: boolean) {
  const token = sessionToken(request, storeSlug, reference);
  if (!token) throw new BackendError("not_found", GENERIC_ORDER_LOOKUP_MESSAGE);
  try {
    return track
      ? await trackOrderBySession(storeSlug, reference, token)
      : await getOrderConfirmationBySession(storeSlug, reference, token);
  } catch (error) {
    if (error instanceof BackendError && ["not_found", "invalid_link", "expired_link"].includes(error.code)) {
      throw new BackendError("not_found", GENERIC_ORDER_LOOKUP_MESSAGE);
    }
    throw error;
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) return notConfigured();
  const { path } = await context.params;
  if (path.length < 3 || path[0] !== "stores") return notFound();
  const storeSlug = path[1];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(storeSlug)) return notFound();
  try {
    if (path.length === 3 && path[2] === "checkout-intents") {
      const created = await createCheckoutIntent(storeSlug, await jsonBody(request), request.headers.get("idempotency-key"));
      const session = await createOrderSession(storeSlug, created.order.orderId, created.accessToken);
      return setOrderSessionCookie(apiData({ order: created.order, handoffUrl: created.handoffUrl }, 201), storeSlug, session);
    }
    if (path.length === 4 && path[2] === "orders" && path[3] === "exchange") {
      await checkRateLimit("order-lookup", requestIdentifier(request), 20, 300);
      const body = await jsonBody(request);
      const result = await exchangeOrderAccess(
        storeSlug,
        typeof body.reference === "string" ? body.reference : "",
        typeof body.accessToken === "string" ? body.accessToken : "",
      );
      return setOrderSessionCookie(apiData({ order: result.order }), storeSlug, result.session);
    }
    if (path.length === 4 && path[2] === "orders" && (path[3] === "confirmation" || path[3] === "track")) {
      await checkRateLimit("order-lookup", requestIdentifier(request), 20, 300);
      const body = await jsonBody(request);
      if ("accessToken" in body) throw new BackendError("invalid_request", "Use the legacy exchange endpoint for an older token; confirmation and tracking use the secure cookie session.");
      const reference = typeof body.reference === "string" ? body.reference : "";
      return apiData(await lookupWithSession(request, storeSlug, reference, path[3] === "track"));
    }
    if (path.length === 5 && path[2] === "orders" && (path[4] === "confirmation" || path[4] === "track")) {
      await checkRateLimit("order-lookup", requestIdentifier(request), 20, 300);
      const body = await jsonBody(request);
      if ("accessToken" in body) throw new BackendError("invalid_request", "Use the legacy exchange endpoint for an older token; confirmation and tracking use the secure cookie session.");
      return apiData(await lookupWithSession(request, storeSlug, path[3], path[4] === "track"));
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
      // Legacy exchange credentials belong only in POST bodies. Do not read or
      // authorize credential-bearing query strings through this GET route.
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
