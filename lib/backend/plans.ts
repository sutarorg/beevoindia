import type { PlanId } from "@/lib/site";

export type ServerPlan = {
  id: PlanId;
  amountMinor: number;
  currency: "INR";
  months: number;
  description: string;
};

/** The browser never supplies these values. Amounts are Razorpay paise. */
export const SERVER_PLANS: Readonly<Record<PlanId, ServerPlan>> = {
  month: { id: "month", amountMinor: 29_900, currency: "INR", months: 1, description: "BEEVO seller subscription — 1 month" },
  quarter: { id: "quarter", amountMinor: 79_900, currency: "INR", months: 3, description: "BEEVO seller subscription — 3 months" },
  year: { id: "year", amountMinor: 249_900, currency: "INR", months: 12, description: "BEEVO seller subscription — 12 months" },
};

export function serverPlan(value: unknown): ServerPlan | null {
  return typeof value === "string" && value in SERVER_PLANS
    ? SERVER_PLANS[value as PlanId]
    : null;
}

export function isPlanId(value: unknown): value is PlanId {
  return serverPlan(value) !== null;
}
