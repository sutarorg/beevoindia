import { NextResponse, type NextRequest } from "next/server";
import { adminApiUnavailable } from "@/lib/api/admin-unavailable";
import { hasRazorpayConfig, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { BackendError } from "@/lib/backend/errors";
import { apiData, apiError, jsonBody } from "@/lib/backend/responses";
import { loginAdmin } from "@/lib/backend/admin-service";
import {
  listAdminAudit,
  listAdminContacts,
  listAdminEmailOutbox,
  listAdminJobs,
  listAdminPlatformPayments,
  listAdminRegistry,
  listAdminSellers,
  listAdminSellerReportedPayments,
  listAdminSubscriptions,
  listAdminSubscriptionOrders,
  listAdminWebhooks,
  getAdminOverview,
} from "@/lib/backend/admin-read-service";
import { changeAdminSellerLifecycle, interveneAdminSubscription, reconcileAdminSubscriptionOrder, retryAdminJob } from "@/lib/backend/admin-mutation-service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

function methodNotAllowed(allow: string) {
  return NextResponse.json(
    { ok: false, code: "invalid_request", message: "This admin endpoint does not support that method." },
    { status: 405, headers: { Allow: allow, "Cache-Control": "no-store, max-age=0" } },
  );
}

function notFound() {
  return apiError(new BackendError("not_found", "The requested admin endpoint was not found."));
}

async function dispatch(request: NextRequest, path: string[]) {
  if (!hasSupabaseConfig()) return adminApiUnavailable();
  const method = request.method;
  const key = request.headers.get("idempotency-key");
  try {
    if (path.length === 1 && path[0] === "login") {
      if (method !== "POST") return methodNotAllowed("POST");
      const result = await loginAdmin(request);
      const response = apiData({ destination: result.destination });
      for (const cookie of result.sessionCookies) response.cookies.set(cookie.name, cookie.value, cookie.options);
      return response;
    }
    if (path.length === 1 && path[0] === "overview") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await getAdminOverview());
    }
    if (path.length === 1 && path[0] === "sellers") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminSellers(request.nextUrl.searchParams));
    }
    if (path.length === 3 && path[0] === "sellers" && path[2] === "lifecycle") {
      if (method !== "PATCH") return methodNotAllowed("PATCH");
      return apiData(await changeAdminSellerLifecycle(path[1], await jsonBody(request), key));
    }
    if (path.length === 1 && path[0] === "subscription-orders") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminSubscriptionOrders(request.nextUrl.searchParams));
    }
    if (path.length === 3 && path[0] === "subscription-orders" && path[2] === "reconcile") {
      if (method !== "PATCH") return methodNotAllowed("PATCH");
      if (!hasSupabaseServiceRole() || !hasRazorpayConfig()) return adminApiUnavailable();
      return apiData(await reconcileAdminSubscriptionOrder(path[1], await jsonBody(request), key));
    }
    if (path.length === 1 && path[0] === "subscriptions") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminSubscriptions(request.nextUrl.searchParams));
    }
    if (path.length === 3 && path[0] === "subscriptions" && path[2] === "intervention") {
      if (method !== "PATCH") return methodNotAllowed("PATCH");
      return apiData(await interveneAdminSubscription(path[1], await jsonBody(request), key));
    }
    if (path.length === 3 && path[0] === "payments" && path[1] === "platform") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminPlatformPayments(request.nextUrl.searchParams));
    }
    if (path.length === 3 && path[0] === "payments" && path[1] === "seller-reported") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminSellerReportedPayments(request.nextUrl.searchParams));
    }
    if (path.length === 1 && path[0] === "contacts") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminContacts(request.nextUrl.searchParams));
    }
    if (path.length === 2 && path[0] === "email" && path[1] === "outbox") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminEmailOutbox(request.nextUrl.searchParams));
    }
    if (path.length === 1 && path[0] === "jobs") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminJobs(request.nextUrl.searchParams));
    }
    if (path.length === 3 && path[0] === "jobs" && path[2] === "retry") {
      if (method !== "PATCH") return methodNotAllowed("PATCH");
      return apiData(await retryAdminJob(path[1], await jsonBody(request), key));
    }
    if (path.length === 1 && path[0] === "webhooks") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminWebhooks(request.nextUrl.searchParams));
    }
    if (path.length === 1 && path[0] === "registry") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminRegistry(request.nextUrl.searchParams));
    }
    if (path.length === 1 && path[0] === "audit") {
      if (method !== "GET") return methodNotAllowed("GET");
      return apiData(await listAdminAudit(request.nextUrl.searchParams));
    }
    return notFound();
  } catch (error) {
    return apiError(error);
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return dispatch(request, (await context.params).path);
}
export async function POST(request: NextRequest, context: RouteContext) {
  return dispatch(request, (await context.params).path);
}
export async function PUT(request: NextRequest, context: RouteContext) {
  return dispatch(request, (await context.params).path);
}
export async function PATCH(request: NextRequest, context: RouteContext) {
  return dispatch(request, (await context.params).path);
}
export async function DELETE(request: NextRequest, context: RouteContext) {
  return dispatch(request, (await context.params).path);
}
