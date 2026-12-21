import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import type { PlanId } from "@/lib/site";
import { hasRazorpayConfig, hasRazorpayWebhookSecret } from "./config";
import { BackendError } from "./errors";
import { SERVER_PLANS, serverPlan } from "./plans";

export type ProviderOrder = {
  id: string;
  amount: number;
  currency: "INR";
  status: string;
  description?: string;
  notes?: Record<string, string>;
};

export type ProviderPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: "INR";
  status: string;
};

function signatureEqual(left: string, right: string) {
  if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

/** Server-only Razorpay adapter. It never accepts an amount from a browser. */
export class RazorpayGateway {
  private readonly client: Razorpay;
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret?: string;

  constructor() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!hasRazorpayConfig() || !keyId || !keySecret) {
      throw new BackendError("not_configured", "Razorpay subscriptions are not connected yet.");
    }
    this.keyId = keyId;
    this.keySecret = keySecret;
    this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    this.client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  get publishableKey() {
    return this.keyId;
  }

  async createSubscriptionOrder(sellerId: string, planId: PlanId, intentId?: string): Promise<ProviderOrder> {
    const plan = serverPlan(planId);
    if (!plan) throw new BackendError("invalid_request", "Choose a valid fixed subscription term.");
    const receiptSuffix = intentId ? intentId.replace(/-/g, "").slice(0, 12) : String(Date.now());
    const receipt = `beevo_${sellerId.replace(/-/g, "").slice(0, 20)}_${receiptSuffix}`.slice(0, 40);
    let order: ProviderOrder;
    try {
      order = await this.client.orders.create({
        amount: plan.amountMinor,
        currency: "INR",
        receipt,
        notes: { beevo_seller_id: sellerId, beevo_plan_id: plan.id, beevo_description: plan.description, ...(intentId ? { beevo_intent_id: intentId } : {}) },
      }) as unknown as ProviderOrder;
    } catch (error) {
      throw new BackendError("service_unavailable", "Razorpay could not create the subscription order. No payment was confirmed.", { cause: error });
    }
    if (!order.id || Number(order.amount) !== plan.amountMinor || order.currency !== "INR") {
      throw new BackendError("reconciliation_required", "The provider order did not match the server plan. Check status before retrying.");
    }
    return order;
  }

  async fetchOrder(orderId: string): Promise<ProviderOrder> {
    if (!/^order_[A-Za-z0-9_-]+$/.test(orderId)) throw new BackendError("invalid_request", "Invalid subscription order id.");
    try {
      return await this.client.orders.fetch(orderId) as unknown as ProviderOrder;
    } catch (error) {
      throw new BackendError("service_unavailable", "The subscription order could not be checked. No access was granted.", { cause: error });
    }
  }

  async fetchPayment(paymentId: string): Promise<ProviderPayment> {
    if (!/^pay_[A-Za-z0-9_-]+$/.test(paymentId)) throw new BackendError("invalid_request", "Invalid payment id.");
    try {
      return await this.client.payments.fetch(paymentId) as unknown as ProviderPayment;
    } catch (error) {
      throw new BackendError("service_unavailable", "The payment could not be checked. No access was granted.", { cause: error });
    }
  }

  verifyCheckoutSignature(paymentId: string, orderId: string, signature: string) {
    if (!this.keySecret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
    const expected = createHmac("sha256", this.keySecret).update(`${orderId}|${paymentId}`).digest("hex");
    return signatureEqual(expected, signature);
  }

  verifyWebhook(rawBody: string, signature: string) {
    if (!hasRazorpayWebhookSecret() || !this.webhookSecret || !signature) return false;
    const expected = createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex");
    return signatureEqual(expected, signature);
  }
}

export function paymentState(status: string): "verified" | "pending" | "failed" | "reconciliation" {
  if (status === "captured") return "verified";
  if (status === "failed") return "failed";
  if (status === "refunded") return "reconciliation";
  if (status === "authorized" || status === "created" || status === "pending") return "pending";
  return "reconciliation";
}

export function planForOrder(orderId: string, planId: PlanId) {
  const plan = SERVER_PLANS[planId];
  if (!plan || !orderId) throw new BackendError("invalid_request", "Invalid subscription order.");
  return plan;
}
