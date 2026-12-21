import type {
  OnboardingDraft,
  PaymentStatusResult,
  PaymentVerificationInput,
  SlugCheckResult,
  SubscriptionOrder,
} from "@/lib/auth/contracts";
import type { PlanId } from "@/lib/site";
import { requestIntegration } from "./http";

export async function loadOnboardingDraft() {
  return requestIntegration<{ draft: OnboardingDraft }>("/api/onboarding/draft", { cache: "no-store" });
}

export async function saveOnboardingDraft(draft: OnboardingDraft) {
  return requestIntegration<{ draft: OnboardingDraft }>("/api/onboarding/draft", {
    method: "PUT",
    body: JSON.stringify({ draft, version: draft.serverVersion ?? null }),
  });
}

export async function checkStoreSlug(slug: string, signal?: AbortSignal) {
  return requestIntegration<SlugCheckResult>(`/api/onboarding/slug?slug=${encodeURIComponent(slug)}`, {
    cache: "no-store",
    signal,
  });
}

export async function submitOnboardingDraft(draft: OnboardingDraft) {
  return requestIntegration<{ accepted: true; draft: OnboardingDraft }>("/api/onboarding/submit", {
    method: "POST",
    body: JSON.stringify({ draft, version: draft.serverVersion ?? null }),
  });
}

/** Only the plan id is sent. Amount and currency are server-controlled. */
export async function createSubscriptionOrder(planId: PlanId, idempotencyKey?: string) {
  return requestIntegration<SubscriptionOrder>("/api/onboarding/payment/order", {
    method: "POST",
    body: JSON.stringify({ planId }),
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  });
}

export async function verifySubscriptionPayment(input: PaymentVerificationInput) {
  return requestIntegration<PaymentStatusResult>("/api/onboarding/payment/verify", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getSubscriptionPaymentStatus(orderId: string) {
  return requestIntegration<PaymentStatusResult>(`/api/onboarding/payment/status?orderId=${encodeURIComponent(orderId)}`, {
    cache: "no-store",
  });
}
