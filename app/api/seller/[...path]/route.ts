import { NextResponse, type NextRequest } from "next/server";
import { hasRazorpayConfig, hasSupabaseConfig, hasSupabaseServiceRole } from "@/lib/backend/config";
import { BackendError } from "@/lib/backend/errors";
import { apiData, apiError, jsonBody, notConfigured } from "@/lib/backend/responses";
import {
  addSellerOrderPayment,
  changeSellerOrderStatus,
  getSellerAccount,
  getSellerCategory,
  getSellerDiscount,
  getSellerOrderRecord,
  getSellerProduct,
  getSellerSecurity,
  getSellerStore,
  listSellerCategories,
  listSellerDiscounts,
  listSellerDiscountUsage,
  listSellerOrderRecords,
  listSellerProducts,
  reorderSellerCategory,
  saveSellerAccount,
  saveSellerCategory,
  saveSellerDiscount,
  saveSellerProduct,
  saveSellerStore,
} from "@/lib/backend/seller-service";
import { mediaForm, mediaKind, uploadSellerMedia } from "@/lib/backend/seller-media-service";
import { getSellerSubscription, listSellerSubscriptionHistory } from "@/lib/backend/seller-subscription-service";
import { createSubscriptionOrder, getSubscriptionPaymentStatus, verifySubscriptionPayment } from "@/lib/backend/payment-service";
import { getSellerAnalytics, getSellerOverview } from "@/lib/backend/seller-insights-service";
import { requireActiveSeller } from "@/lib/backend/supabase";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

function methodNotAllowed(allow: string) {
  return NextResponse.json(
    { ok: false, code: "invalid_request", message: "This seller endpoint does not support that method." },
    { status: 405, headers: { Allow: allow, "Cache-Control": "no-store, max-age=0" } },
  );
}

function notFound() {
  return apiError(new BackendError("not_found", "The requested seller endpoint was not found."));
}

function notImplemented() {
  return apiError(new BackendError("not_configured", "This seller operation is not implemented yet. No data was loaded and no change was made."));
}

class MethodNotAllowed extends BackendError {
  readonly allow: string;

  constructor(allowed: string[]) {
    super("invalid_request", "This seller endpoint does not support that method.", { status: 405 });
    this.allow = allowed.join(", ");
  }
}

function requireMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) throw new MethodNotAllowed(allowed);
}

async function readForm(request: NextRequest): Promise<FormData> {
  try {
    return mediaForm(await request.formData());
  } catch (error) {
    if (error instanceof BackendError) throw error;
    throw new BackendError("invalid_request", "Send a valid multipart image upload.");
  }
}

async function dispatch(request: NextRequest, path: string[]) {
  if (!hasSupabaseConfig()) return notConfigured();
  const method = request.method;
  const key = request.headers.get("idempotency-key");
  try {
    // Account and subscription recovery deliberately remain available to a
    // verified seller without an active plan. Every commerce read/write crosses
    // the same database-enforced entitlement boundary before service loading.
    const commerceOperation =
      (path[0] === "store" && (path.length === 1 || path.length === 2 && path[1] === "logo")) ||
      (path[0] === "products" && (path.length === 1 || path.length === 2 || path.length === 3 && path[2] === "media")) ||
      (path[0] === "categories" && (path.length === 1 || path.length === 2)) ||
      (path[0] === "discounts" && (path.length === 1 || path.length === 2 || path.length === 3 && path[2] === "usage")) ||
      (path[0] === "orders" && (path.length === 1 || path.length === 2 || path.length === 3 && ["status", "payments"].includes(path[2]))) ||
      (path[0] === "overview" && path.length === 1) ||
      (path[0] === "analytics" && (path.length === 1 || path.length === 2 && ["overview", "sales", "products"].includes(path[1])));
    if (commerceOperation) await requireActiveSeller();
    if (path[0] === "subscription" && path[1] === "payment") {
      if (!hasSupabaseServiceRole() || !hasRazorpayConfig()) return notConfigured();
      if (path.length === 3 && path[2] === "order") {
        requireMethod(method, ["POST"]);
        return apiData(await createSubscriptionOrder(request), 201);
      }
      if (path.length === 3 && path[2] === "status") {
        requireMethod(method, ["GET"]);
        return apiData(await getSubscriptionPaymentStatus(request));
      }
      if (path.length === 3 && path[2] === "verify") {
        requireMethod(method, ["POST"]);
        return apiData(await verifySubscriptionPayment(request));
      }
      return notFound();
    }
    if (path[0] === "subscription" && path.length === 1) {
      requireMethod(method, ["GET"]);
      return apiData(await getSellerSubscription());
    }
    if (path[0] === "subscription" && path.length === 2 && path[1] === "history") {
      requireMethod(method, ["GET"]);
      return apiData(await listSellerSubscriptionHistory(request.nextUrl.searchParams));
    }
    if (path[0] === "store") {
      if (path.length === 1) {
        requireMethod(method, ["GET", "PUT"]);
        if (method === "GET") return apiData(await getSellerStore());
        return apiData(await saveSellerStore(await jsonBody(request), key));
      }
      if (path.length === 2 && path[1] === "logo" && method === "POST") {
        return apiData(await uploadSellerMedia("store_logo", null, await readForm(request), key), 201);
      }
      return notFound();
    }

    if (path[0] === "account") {
      if (path.length === 1) {
        requireMethod(method, ["GET", "PUT"]);
        if (method === "GET") return apiData(await getSellerAccount());
        return apiData(await saveSellerAccount(await jsonBody(request), key));
      }
      if (path.length === 2 && path[1] === "avatar" && method === "POST") {
        return apiData(await uploadSellerMedia("avatar", null, await readForm(request), key), 201);
      }
      if (path.length === 2 && path[1] === "security" && method === "GET") return apiData(await getSellerSecurity());
      if (path.length === 2 && path[1] === "notifications" && method === "PUT") {
        return apiData(await saveSellerAccount(await jsonBody(request), key, true));
      }
      return notFound();
    }

    if (path[0] === "products") {
      if (path.length === 1) {
        requireMethod(method, ["GET", "POST"]);
        if (method === "GET") return apiData(await listSellerProducts(request.nextUrl.searchParams));
        return apiData(await saveSellerProduct(await jsonBody(request), null, key), 201);
      }
      if (path.length === 2) {
        requireMethod(method, ["GET", "PUT"]);
        if (method === "GET") return apiData(await getSellerProduct(path[1]));
        return apiData(await saveSellerProduct(await jsonBody(request), path[1], key));
      }
      if (path.length === 3 && path[2] === "media" && method === "POST") {
        const kind = mediaKind("product");
        if (!kind) return notFound();
        return apiData(await uploadSellerMedia(kind, path[1], await readForm(request), key), 201);
      }
      return notFound();
    }

    if (path[0] === "categories") {
      if (path.length === 1) {
        requireMethod(method, ["GET", "POST"]);
        if (method === "GET") return apiData(await listSellerCategories(request.nextUrl.searchParams));
        return apiData(await saveSellerCategory(await jsonBody(request), null, key), 201);
      }
      if (path.length === 2 && path[1] === "reorder" && method === "PATCH") {
        return apiData(await reorderSellerCategory(await jsonBody(request), key));
      }
      if (path.length === 2) {
        requireMethod(method, ["GET", "PUT", "PATCH"]);
        if (method === "GET") return apiData(await getSellerCategory(path[1]));
        return apiData(await saveSellerCategory(await jsonBody(request), path[1], key));
      }
      return notFound();
    }

    if (path[0] === "discounts") {
      if (path.length === 1) {
        requireMethod(method, ["GET", "POST"]);
        if (method === "GET") return apiData(await listSellerDiscounts(request.nextUrl.searchParams));
        return apiData(await saveSellerDiscount(await jsonBody(request), null, key), 201);
      }
      if (path.length === 2) {
        requireMethod(method, ["GET", "PUT"]);
        if (method === "GET") return apiData(await getSellerDiscount(path[1]));
        return apiData(await saveSellerDiscount(await jsonBody(request), path[1], key));
      }
      if (path.length === 3 && path[2] === "usage" && method === "GET") {
        return apiData(await listSellerDiscountUsage(path[1], request.nextUrl.searchParams));
      }
      return notFound();
    }

    if (path[0] === "orders") {
      if (path.length === 1 && method === "GET") return apiData(await listSellerOrderRecords(request.nextUrl.searchParams));
      if (path.length === 2 && method === "GET") return apiData(await getSellerOrderRecord(path[1]));
      if (path.length === 3 && path[2] === "status" && method === "PATCH") {
        return apiData(await changeSellerOrderStatus(path[1], await jsonBody(request), key));
      }
      if (path.length === 3 && path[2] === "payments" && method === "POST") {
        return apiData(await addSellerOrderPayment(path[1], await jsonBody(request), key), 201);
      }
      return notFound();
    }

    if (path[0] === "overview" && path.length === 1) {
      requireMethod(method, ["GET"]);
      return apiData(await getSellerOverview());
    }
    if (path[0] === "analytics" && (path.length === 1 || path.length === 2 && ["overview", "sales", "products"].includes(path[1]))) {
      requireMethod(method, ["GET"]);
      const view = path.length === 1 ? "overview" : path[1] as "overview" | "sales" | "products";
      return apiData(await getSellerAnalytics(request.nextUrl.searchParams, view));
    }

    // Traffic and conversion require durable event sources that are not present.
    // Keep only those known views explicitly unavailable; unknown paths are 404.
    if (path[0] === "analytics" && path.length === 2 && (path[1] === "traffic" || path[1] === "conversion")) return notImplemented();
    return notFound();
  } catch (error) {
    if (error instanceof MethodNotAllowed) return methodNotAllowed(error.allow);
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
