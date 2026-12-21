import type { PlanId } from "@/lib/site";
import type { SellerList, SellerSubscription, SellerSubscriptionReceipt } from "@/lib/seller/contracts";
import { BackendError } from "./errors";
import { isPlanId } from "./plans";
import { pagination, paginationResult } from "./validation";
import { createUserClient, requireVerifiedSeller, type DbClient } from "./supabase";

type Row = Record<string, unknown>;

async function context(): Promise<{ client: DbClient; sellerId: string }> {
  const client = await createUserClient();
  const { seller } = await requireVerifiedSeller(client);
  return { client, sellerId: seller.id };
}

async function rows(query: PromiseLike<{ data: Row[] | null; error: unknown }>): Promise<Row[]> {
  const { data, error } = await Promise.resolve(query);
  if (error) throw new BackendError("service_unavailable", "Subscription records could not be loaded.", { cause: error });
  return data ?? [];
}

async function one(query: PromiseLike<{ data: Row | null; error: unknown }>): Promise<Row | null> {
  const { data, error } = await Promise.resolve(query);
  if (error) throw new BackendError("service_unavailable", "Subscription records could not be loaded.", { cause: error });
  return data;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function minor(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function receipt(row: Row, order: Row | undefined): SellerSubscriptionReceipt {
  const status = text(row.status);
  const allowed = ["pending", "failed", "verified", "expired", "reconciliation"];
  const safeStatus = allowed.includes(status) ? status as SellerSubscriptionReceipt["status"] : "reconciliation";
  return {
    id: text(row.id), orderId: text(order?.provider_order_id), amount: minor(row.amount_minor ?? order?.amount_minor) / 100,
    currency: "INR", status: safeStatus, createdAt: text(row.received_at ?? row.created_at ?? order?.created_at),
    verifiedAt: safeStatus === "verified" ? text(row.processed_at ?? order?.signature_verified_at) || null : null,
  };
}

export async function getSellerSubscription(): Promise<SellerSubscription> {
  const { client, sellerId } = await context();
  const subscription = await one(client.from("seller_subscriptions").select("*").eq("seller_id", sellerId).maybeSingle());
  if (!subscription) return { planId: null, status: "none", startsAt: null, expiresAt: null, access: "none", manualRenewal: true, receipts: [] };
  const orderRows = await rows(client.from("platform_subscription_orders").select("id,provider_order_id,amount_minor,status,created_at,signature_verified_at").eq("seller_id", sellerId).not("provider_order_id", "is", null).order("created_at", { ascending: false }).limit(100));
  const orderIds = orderRows.map((row) => text(row.id)).filter(Boolean);
  const receiptRows = orderIds.length ? await rows(client.from("platform_payment_receipts").select("*").in("subscription_order_id", orderIds)) : [];
  const orders = new Map(orderRows.map((row) => [text(row.id), row]));
  const receipts = receiptRows.map((row) => receipt(row, orders.get(text(row.subscription_order_id)))).filter((item) => item.orderId);
  const status = text(subscription.status) as SellerSubscription["status"];
  const active = (status === "active" || status === "manual_grant") && Boolean(subscription.ends_at && Date.parse(text(subscription.ends_at)) > Date.now());
  return {
    planId: isPlanId(subscription.plan_id) ? subscription.plan_id as PlanId : null,
    status, startsAt: subscription.starts_at ? text(subscription.starts_at) : null,
    expiresAt: subscription.ends_at ? text(subscription.ends_at) : null,
    access: active ? "active" : "none", manualRenewal: true, receipts,
  };
}

export async function listSellerSubscriptionHistory(searchParams: URLSearchParams): Promise<SellerList<SellerSubscriptionReceipt>> {
  const { client, sellerId } = await context();
  const { page, pageSize, from, to } = pagination(searchParams);
  const { data, error, count } = await client.from("platform_subscription_orders").select("id,provider_order_id,amount_minor,status,created_at,signature_verified_at", { count: "exact" }).eq("seller_id", sellerId).not("provider_order_id", "is", null).order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Subscription history could not be loaded.", { cause: error });
  const orderRows = (data ?? []) as Row[];
  const ids = orderRows.map((row) => text(row.id)).filter(Boolean);
  const receiptRows = ids.length ? await rows(client.from("platform_payment_receipts").select("*").in("subscription_order_id", ids)) : [];
  const receipts = new Map<string, Row>();
  for (const row of receiptRows) {
    const orderId = text(row.subscription_order_id);
    if (orderId && !receipts.has(orderId)) receipts.set(orderId, row);
  }
  const items = orderRows.map((order) => {
    const id = text(order.id);
    const receiptRow = receipts.get(id);
    return receiptRow ? receipt(receiptRow, order) : receipt({
      id, amount_minor: order.amount_minor, status: text(order.status), received_at: text(order.created_at), processed_at: order.signature_verified_at,
    }, order);
  }).filter((item) => item.orderId);
  return paginationResult(items, page, pageSize, count ?? items.length);
}
