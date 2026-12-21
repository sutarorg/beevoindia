import type { PlanId } from "@/lib/site";

export type SellerPublicationStatus = "draft" | "published" | "archived";
export type SellerOrderStatus = "new" | "confirmed" | "processing" | "completed" | "cancelled";
export type SellerPaymentMethod = "cash" | "upi" | "bank_transfer" | "other";

export type SellerPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type SellerList<T> = {
  items: T[];
  pagination: SellerPagination;
};

export type SellerMedia = {
  id: string;
  name: string;
  url: string;
  alt: string;
  position: number;
  uploadStatus: "pending" | "uploaded" | "failed";
};

export type SellerOption = {
  id: string;
  name: string;
  values: string[];
};

export type SellerVariant = {
  id: string;
  combination: Record<string, string>;
  label: string;
  sku: string;
  price: number;
  stock: number;
  archived: boolean;
};

export type SellerProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  categoryName: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  costPrice: number | null;
  currency: "INR";
  images: SellerMedia[];
  trackInventory: boolean;
  stock: number;
  outOfStock: boolean;
  options: SellerOption[];
  variants: SellerVariant[];
  sizeChart: string;
  attributes: string;
  seoTitle: string;
  seoDescription: string;
  publicationStatus: SellerPublicationStatus;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SellerProductListItem = Pick<
  SellerProduct,
  "id" | "name" | "slug" | "sku" | "price" | "categoryName" | "stock" | "outOfStock" | "publicationStatus"
> & {
  imageUrl: string | null;
  variantCount: number;
};

export type SellerCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
  position: number;
  archived: boolean;
  productCount: number;
};

export type SellerDiscount = {
  id: string;
  code: string;
  name: string;
  ruleDescription: string;
  scope: "products" | "categories";
  discountType: "percent" | "fixed";
  /** Percent (0–100) or fixed INR; the server converts fixed INR to paise. */
  discountValue: number;
  targetIds: string[];
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  usageCount: number;
  active: boolean;
  status: "draft" | "active" | "scheduled" | "expired" | "disabled";
};

export type SellerOrderListItem = {
  id: string;
  reference: string;
  customerName: string;
  phone: string;
  itemCount: number;
  requestedTotal: number;
  createdAt: string;
  status: SellerOrderStatus;
  sellerReportedAmount: number;
  outstandingBalance: number;
};

export type SellerOrderItem = {
  id: string;
  productId: string;
  productName: string;
  variantId: string | null;
  variantLabel: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl: string | null;
};

export type SellerOrderStatusEvent = {
  id: string;
  status: SellerOrderStatus;
  note: string;
  createdAt: string;
};

export type SellerPayment = {
  id: string;
  amount: number;
  method: SellerPaymentMethod;
  date: string;
  note: string;
  recordedAt: string;
};

export type SellerOrder = SellerOrderListItem & {
  email: string | null;
  deliveryAddress: string;
  notes: string;
  items: SellerOrderItem[];
  statusHistory: SellerOrderStatusEvent[];
  payments: SellerPayment[];
};

export type SellerStore = {
  slug: string;
  displayName: string;
  description: string;
  logoUrl: string | null;
  announcement: string;
  whatsappCountryCode: "+91";
  whatsappNumber: string;
  businessEmail: string;
  businessPhone: string;
  returnsPolicy: string;
  termsPolicy: string;
  shippingPolicy: string;
  dispatchInfo: string;
  deliveryInfo: string;
  shippingCharges: string;
  publicationStatus: SellerPublicationStatus;
  brand: {
    primaryColor: string;
    accentColor: string;
    font: "plus-jakarta-sans";
  };
};

export type SellerMetricPoint = {
  label: string;
  value: number;
};

export type SellerMetricSeries = {
  id: string;
  label: string;
  unit: "count" | "INR" | "percent";
  points: SellerMetricPoint[];
};

export type SellerAnalytics = {
  period: { from: string; to: string; timezone: string };
  metrics: {
    orderRequests?: number;
    requestedOrderValue?: number;
    sellerRecordedPayments?: number;
    outstandingBalance?: number;
    visitors?: number;
    sessions?: number;
    events?: number;
  };
  trends: SellerMetricSeries[];
  funnel: Array<{ label: string; value: number }>;
  statusDistribution: Array<{ label: string; value: number }>;
  bestProducts: Array<{ id: string; name: string; imageUrl: string | null; orderCount: number; requestedValue: number }>;
  weekdayActivity: SellerMetricPoint[];
};

export type SellerSubscriptionReceipt = {
  id: string;
  orderId: string;
  amount: number;
  currency: "INR";
  status: "pending" | "failed" | "verified" | "expired" | "reconciliation";
  createdAt: string;
  verifiedAt: string | null;
};

export type SellerSubscription = {
  planId: PlanId | null;
  status: "none" | "pending" | "failed" | "active" | "expired" | "manual_grant" | "reconciliation";
  startsAt: string | null;
  expiresAt: string | null;
  access: "active" | "none";
  manualRenewal: true;
  receipts: SellerSubscriptionReceipt[];
};

export type SellerAccount = {
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  notificationPreferences: {
    newOrder: boolean;
    orderUpdates: boolean;
    sound: boolean;
  };
};

export type SellerOrderStatusInput = { status: SellerOrderStatus };
export type SellerPaymentInput = {
  amount: number;
  method: SellerPaymentMethod;
  date: string;
  note: string;
};

export type SellerProductInput = Omit<SellerProduct, "id" | "createdAt" | "updatedAt">;
export type SellerCategoryInput = Omit<SellerCategory, "id" | "productCount">;
export type SellerDiscountInput = Omit<SellerDiscount, "id" | "usageCount" | "status" | "usageLimit"> & {
  usageLimit: number;
};
export type SellerStoreInput = Omit<SellerStore, "logoUrl"> & {
  logoUrl: string | null;
  /** Optional confirmed media id; logoUrl remains the UI-safe representation. */
  logoMediaId?: string | null;
};
export type SellerAccountInput = Pick<SellerAccount, "name" | "email" | "avatarUrl">;

export type SellerOverview = {
  kpis: {
    orderRequests: number;
    requestedOrderValue: number;
    sellerReportedPayments: number;
    outstandingBalance: number;
  };
  trends: SellerMetricSeries[];
  funnel: Array<{ label: string; value: number }>;
  statusDistribution: Array<{ label: string; value: number }>;
  recentOrders: SellerOrderListItem[];
  products: SellerProductListItem[];
  activity: Array<{ id: string; label: string; detail: string; createdAt: string }>;
};

export type SellerDiscountUsage = {
  id: string;
  orderReference: string;
  appliedAt: string;
  discountAmount: number;
  status: string;
};

export type SellerSecurity = {
  emailVerified: boolean;
  passwordChangedAt: string | null;
  activeSessions: Array<{ id: string; label: string; lastActiveAt: string }>;
};
