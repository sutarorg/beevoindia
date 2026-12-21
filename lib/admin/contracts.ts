import type { PlanId } from "@/lib/site";

export type AdminEnvironment = "production" | "staging";
export type AdminRole = "super_admin";
export type AdminSection =
  | "overview"
  | "sellers"
  | "subscriptions"
  | "payments"
  | "contacts"
  | "email"
  | "jobs"
  | "webhooks"
  | "registry"
  | "audit";

export type AdminIdentity = {
  authUserId: string;
  email: string;
  displayName: string | null;
  role: AdminRole;
  enabled: true;
};

/** Only a server-verified response may supply these values to the UI. */
export type AdminSession = {
  admin: AdminIdentity;
  environment: AdminEnvironment;
  environmentSource: "server";
  sessionFreshness: string;
};

export type AdminAccessStatus =
  | "allowed"
  | "unauthenticated"
  | "unverified"
  | "not_registered"
  | "disabled"
  | "configuration_error"
  | "registry_unavailable"
  | "service_unavailable";

export type AdminAccessResult =
  | { status: "allowed"; data: AdminSession }
  | { status: Exclude<AdminAccessStatus, "allowed">; code?: AdminFailureCode; correlationId?: string };

export type AdminFailureCode =
  | "not_configured"
  | "network"
  | "invalid_response"
  | "invalid_request"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "unverified"
  | "not_registered"
  | "disabled"
  | "registry_unavailable"
  | "rate_limited"
  | "service_unavailable";

export type AdminFailure = {
  ok: false;
  code: AdminFailureCode;
  message: string;
  correlationId?: string;
};

export type AdminResult<T> = { ok: true; data: T } | AdminFailure;

export type AdminPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type AdminList<T> = {
  items: T[];
  pagination: AdminPagination;
  freshness: string;
};

export type AdminRecentRecord = {
  id: string;
  label: string;
  detail: string;
  status: string;
  createdAt: string;
};

export type AdminAuditEvent = {
  id: string;
  actorAuthUserId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  reason: string;
  occurredAt: string;
  beforeSummary: string | null;
  afterSummary: string | null;
  correlationId: string | null;
};

export type AdminOverview = {
  period: { from: string | null; to: string | null; timezone: string };
  freshness: string;
  metrics: {
    platformAccounts: number | null;
    sellerAccounts: number | null;
    stores: number | null;
    publishedStores: number | null;
    products: number | null;
    activeSubscriptions: number | null;
    expiredSubscriptions: number | null;
    operationalAlerts: number | null;
  };
  platformSubscriptionPayments: {
    verifiedTotalMinor: number | null;
    pendingTotalMinor: number | null;
    currency: "INR";
  };
  sellerReportedOrderPayments: {
    totalMinor: number | null;
    currency: "INR";
    verification: "seller_reported";
  };
  operationalAlerts: {
    failedWebhooks: number | null;
    failedEmails: number | null;
    failedJobs: number | null;
    reconciliationRequired: number | null;
  };
  recentSignups: AdminRecentRecord[];
  recentStores: AdminRecentRecord[];
  recentSubscriptionEvents: AdminRecentRecord[];
  recentAdminActions: AdminAuditEvent[];
  unavailable: string[];
};

export type AdminSellerLifecycle = "active" | "suspended" | "archived";
export type AdminPublicationStatus = "draft" | "published" | "archived";
export type AdminSubscriptionStatus = "none" | "pending" | "active" | "expired" | "manual_grant" | "failed" | "reconciliation";
export type AdminAccessSource = "none" | "razorpay_verified" | "manual_admin_grant";

export type AdminSellerListItem = {
  id: string;
  sellerName: string;
  sellerEmail: string;
  emailVerified: boolean;
  lifecycleStatus: AdminSellerLifecycle;
  store: {
    id: string;
    slug: string;
    displayName: string;
    lifecycleStatus: AdminSellerLifecycle;
    publicationStatus: AdminPublicationStatus;
  } | null;
  subscription: {
    planId: PlanId | null;
    status: AdminSubscriptionStatus;
    expiresAt: string | null;
    accessSource: AdminAccessSource;
  };
  issues: string[];
  createdAt: string;
  updatedAt: string;
};

export type AdminLifecycleInput = {
  desiredState: AdminSellerLifecycle;
  reason: string;
  confirmation: true;
  expectedUpdatedAt: string;
};

export type AdminLifecycleResult = {
  seller: AdminSellerListItem;
  audit: AdminAuditEvent;
};

export type AdminSubscriptionListItem = {
  id: string;
  sellerId: string;
  storeSlug: string;
  planId: PlanId;
  status: AdminSubscriptionStatus;
  startsAt: string | null;
  endsAt: string | null;
  paymentState: "verified" | "pending" | "failed" | "not_applicable" | "reconciliation";
  accessSource: AdminAccessSource;
  providerPaymentId?: string;
  providerStatus?: string;
  updatedAt: string;
};

export type AdminSubscriptionInterventionInput = {
  action: "extend" | "manual_grant";
  newEndsAt: string;
  reason: string;
  confirmation: true;
  expectedUpdatedAt: string;
};

export type AdminSubscriptionInterventionResult = {
  subscription: AdminSubscriptionListItem;
  audit: AdminAuditEvent;
};

export type AdminPlatformPayment = {
  id: string;
  provider: "razorpay";
  providerPaymentId?: string;
  amountMinor: number;
  currency: "INR";
  status: "pending" | "verified" | "failed" | "reconciliation";
  receivedAt: string;
  processedAt: string | null;
  reconciliationStatus: "not_required" | "pending" | "required" | "complete";
};

export type AdminSubscriptionOrder = {
  id: string;
  sellerId: string;
  storeSlug: string;
  planId: PlanId;
  status: "pending" | "verified" | "failed" | "expired" | "reconciliation";
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amountMinor: number;
  currency: "INR";
  createdAt: string;
  updatedAt: string;
};

export type AdminSubscriptionOrderReconcileResult = {
  order: AdminSubscriptionOrder;
  audit: AdminAuditEvent;
};

/** Seller-entered ledger data is deliberately labelled and is not a BEEVO receipt. */
export type AdminSellerReportedPayment = {
  id: string;
  storeSlug: string;
  orderReference: string;
  amountMinor: number;
  currency: "INR";
  method: string;
  recordedAt: string;
  verification: "seller_reported";
};

export type AdminContact = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "resolved" | "closed";
  emailDelivery: "not_queued" | "queued" | "processing" | "accepted" | "failed" | "not_applicable";
  createdAt: string;
  updatedAt: string;
};

export type AdminEmailOutboxItem = {
  id: string;
  recipient: string;
  status: "queued" | "processing" | "accepted" | "failed";
  attempts: number;
  nextRetryAt: string | null;
  lastSafeError: string | null;
  acceptedAt: string | null;
  updatedAt: string;
};

export type AdminJobRun = {
  id: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  result: string | null;
  sanitizedError: string | null;
  retrySafe: boolean;
  updatedAt: string;
};

export type AdminJobRetryInput = {
  expectedStatus: "failed";
  expectedUpdatedAt: string;
};

export type AdminJobRetryResult = {
  job: AdminJobRun;
  audit: AdminAuditEvent;
};

export type AdminWebhookEvent = {
  id: string;
  eventName: string;
  receivedAt: string;
  processedAt: string | null;
  result: "received" | "processed" | "rejected" | "duplicate";
  reconciliationStatus: "not_required" | "pending" | "required" | "complete";
  sanitizedFailure: string | null;
};

export type AdminRegistryEntry = {
  id: string;
  authUserId: string;
  email: string;
  displayName: string | null;
  role: AdminRole;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminLoginInput = { email: string; password: string; next: string };
export type AdminLoginResult = { destination: string };
