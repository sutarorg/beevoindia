export const STORE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const STORE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const ORDER_REFERENCE_PATTERN = /^BEV-[A-F0-9]{12}$/;

export type StoreSource = "showcase" | "server";
export type StoreCategory = "clothing" | "jewellery" | "home" | "beauty" | "handmade" | "food" | "other-physical";
export type VariantAvailability = "available" | "unavailable" | "unknown";

export type StoreImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type StoreOption = {
  name: string;
  values: string[];
};

export type StoreVariant = {
  id: string;
  label: string;
  options: Record<string, string>;
  priceMinor: number;
  availability: VariantAvailability;
};

export type StoreProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  details: string[];
  collectionSlug: string;
  images: StoreImage[];
  priceMinor: number;
  currency: "INR";
  options: StoreOption[];
  variants: StoreVariant[];
  serverBacked: boolean;
};

export type StoreCollection = {
  id: string;
  slug: string;
  name: string;
  description: string;
};

export type Store = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: StoreCategory;
  heroImage: StoreImage;
  collections: StoreCollection[];
  products: StoreProduct[];
  source: StoreSource;
  serverBacked: boolean;
};

export type CartItem = {
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  image: StoreImage | null;
  quantity: number;
  /** Browser snapshot only; Prompt 6 must re-price every line server-side. */
  priceMinor: number;
  serverBacked: boolean;
};

export type CartSnapshot = {
  version: 1;
  storeSlug: string;
  items: CartItem[];
};

export type CheckoutCustomer = {
  fullName: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  note: string;
};

export type CheckoutItemInput = {
  productId: string;
  variantId: string;
  quantity: number;
};

export type CheckoutIntentInput = {
  items: CheckoutItemInput[];
  customer: CheckoutCustomer;
  /** Optional server-validated seller discount code; never a browser amount. */
  discountCode?: string;
};

export type OrderEventType = "request_saved" | "whatsapp_opened" | "message_sent" | "seller_confirmed" | "cancelled";
export type OrderStatus = OrderEventType;

export type OrderEvent = {
  type: OrderEventType;
  at: string;
};

export type PublicOrderItem = {
  productId: string;
  productName: string;
  variantId: string | null;
  variantLabel: string | null;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  image: StoreImage | null;
};

/** Deliberately contains no customer name, phone, email, or delivery address. */
export type PublicOrder = {
  orderId: string;
  reference: string;
  storeSlug: string;
  currency: "INR";
  status: OrderStatus;
  createdAt: string;
  items: PublicOrderItem[];
  subtotalMinor: number;
  /** Present for discounted server-backed orders; absent in legacy fixtures. */
  discountMinor?: number;
  totalMinor?: number;
  shippingStatus: "seller_confirmation_required";
  events: OrderEvent[];
};

export type CheckoutIntentResponse = {
  order: PublicOrder;
  accessToken: string;
  /** Null means no WhatsApp handoff was supplied; never infer one. */
  handoffUrl: string | null;
};

export type OrderConfirmationResponse = {
  order: PublicOrder;
};

export type TrackedOrderResponse = {
  order: PublicOrder;
};

export type StoreApiFailureCode =
  | "not_configured"
  | "network"
  | "invalid_response"
  | "invalid_request"
  | "not_found"
  | "unauthorized"
  | "service_unavailable";

export type StoreApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: StoreApiFailureCode; message: string };

export const GENERIC_ORDER_LOOKUP_MESSAGE =
  "We could not find an order with that reference and access token. Check both and try again.";
