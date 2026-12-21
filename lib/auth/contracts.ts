import type { PlanId } from "@/lib/site";

export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export type BusinessDraft = {
  name: string;
  category: string;
  contactName: string;
};

export type StoreLogoDraft = {
  name: string;
  type: string;
  dataUrl: string;
};

export type StoreDraft = {
  displayName: string;
  slug: string;
  description: string;
  logo: StoreLogoDraft | null;
};

export type ContactDraft = {
  whatsappCountryCode: "+91";
  whatsappNumber: string;
  businessEmail: string;
  businessPhone: string;
};

export type ProductDraft = {
  name: string;
  description: string;
  price: string;
};

export type OnboardingDraft = {
  currentStep: OnboardingStep;
  furthestStep: OnboardingStep;
  business: BusinessDraft;
  store: StoreDraft;
  contact: ContactDraft;
  product: ProductDraft;
  plan: PlanId | null;
  paymentOrderId: string | null;
  updatedAt: string | null;
  /** Server draft version for optimistic concurrency; never a credential. */
  serverVersion?: number;
};

export type IntegrationFailureCode =
  | "not_configured"
  | "network"
  | "invalid_response"
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "invalid_credentials"
  | "email_exists"
  | "account_lookup_failed"
  | "slug_taken"
  | "invalid_link"
  | "expired_link"
  | "payment_failed"
  | "payment_pending"
  | "reconciliation_required"
  | "service_unavailable";

export type IntegrationFailure = {
  ok: false;
  code: IntegrationFailureCode;
  message: string;
  retryAfter?: number;
};

export type IntegrationResult<T> =
  | { ok: true; data: T }
  | IntegrationFailure;

export type SignupInput = {
  email: string;
  password: string;
  consent: true;
};

export type SignupResult =
  | { verificationRequired: true }
  | { verificationRequired: false; destination: "/login" };

export type LoginInput = {
  email: string;
  password: string;
  next: string;
};

export type LoginResult = {
  // The server/account resolver owns this destination. The browser only validates it.
  destination: string;
};

export type ForgotPasswordInput = { email: string };
export type ForgotPasswordResult = { accepted: true };

export type ResetPasswordInput = { password: string };
export type ResetPasswordResult = { updated: true };

export type ResendVerificationInput = { email: string };
export type ResendVerificationResult = { accepted: true };

export type VerificationStatus =
  | "pending"
  | "already_verified"
  | "invalid"
  | "expired"
  | "missing"
  | "unavailable";

export type VerificationStatusResult = {
  status: VerificationStatus;
  destination?: string;
};

export type RecoveryStatus = "valid" | "invalid" | "expired" | "missing" | "unavailable";
export type RecoveryStatusResult = { status: RecoveryStatus };

export type SlugCheckResult = {
  slug: string;
  available: boolean;
};

export type SubscriptionOrder = {
  orderId: string;
  checkout: {
    key: string;
    amount: number;
    currency: "INR";
    orderId: string;
    description: string;
  };
};

export type RazorpayPaymentCallback = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

export type PaymentVerificationInput = {
  paymentId: string;
  orderId: string;
  signature: string;
};

export type PaymentStatus = "verified" | "pending" | "failed" | "reconciliation";

export type PaymentStatusResult = {
  status: PaymentStatus;
  entitlement: "active" | "none";
  orderId: string;
};
