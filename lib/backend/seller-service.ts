import type { User } from "@supabase/supabase-js";
import type {
  SellerAccount,
  SellerCategory,
  SellerDiscount,
  SellerDiscountUsage,
  SellerList,
  SellerMedia,
  SellerOption,
  SellerProduct,
  SellerProductListItem,
  SellerStore,
  SellerVariant,
} from "@/lib/seller/contracts";
import { normalizeIndianNumber } from "@/lib/auth/validation";
import { BackendError, type BackendErrorCode } from "./errors";
import { payloadHash } from "./crypto";
import { createUserClient, requireVerifiedSeller, type DbClient } from "./supabase";
import { idempotencyKey as parseIdempotencyKey, pagination, paginationResult, record, text, uuid } from "./validation";
import { getSellerOrder, listSellerOrders, recordSellerPayment, updateSellerOrderStatus } from "./order-service";

type Row = Record<string, unknown>;
type SellerContext = {
  client: DbClient;
  seller: { id: string; email: string; name: string | null };
  user: User;
};

const PUBLICATION = new Set(["draft", "published", "archived"]);
const ORDER_STATUSES = new Set(["new", "confirmed", "processing", "completed", "cancelled"]);
const PHYSICAL_CATEGORIES = new Set(["clothing", "jewellery", "handmade", "home", "beauty", "food", "other-physical"]);
const UUID_SOURCE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function string(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function boolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function rows<T = Row>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  return Promise.resolve(query).then(({ data, error }) => {
    if (error) throw new BackendError("service_unavailable", "The seller records could not be loaded.", { cause: error });
    return data ?? [];
  });
}

async function one(query: PromiseLike<{ data: Row | null; error: unknown }>, message: string): Promise<Row | null> {
  const { data, error } = await query;
  if (error) throw new BackendError("service_unavailable", message, { cause: error });
  return data;
}

async function sellerContext(): Promise<SellerContext> {
  const client = await createUserClient();
  const { seller, user } = await requireVerifiedSeller(client);
  return { client, seller: seller as { id: string; email: string; name: string | null }, user };
}

async function storeRow(context: SellerContext): Promise<Row | null> {
  return one(context.client.from("stores").select("*").eq("seller_id", context.seller.id).maybeSingle(), "The seller store could not be loaded.");
}

async function requireStore(context: SellerContext): Promise<Row> {
  const store = await storeRow(context);
  if (!store) throw new BackendError("conflict", "Create and save a store before managing catalogue records.");
  return store;
}

function key(value: unknown): string {
  return parseIdempotencyKey(value);
}

function optionalText(value: unknown, label: string, max: number): string {
  if (value === undefined || value === null || value === "") return "";
  return text(value, label, max);
}

function boolInput(value: unknown, label: string, fallback = false): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new BackendError("invalid_request", `${label} must be true or false.`);
  return value;
}

function integerInput(value: unknown, label: string, fallback: number, min = 0, max = 1_000_000): number {
  const candidate = value === undefined || value === null || value === "" ? fallback : typeof value === "number" ? value : typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : Number.NaN;
  if (!Number.isSafeInteger(candidate) || candidate < min || candidate > max) throw new BackendError("invalid_request", `${label} is outside the allowed range.`);
  return candidate;
}

function inrMinor(value: unknown, label: string, fallback: number | null = null): number | null {
  if (value === undefined || value === null || value === "") return fallback;
  const candidate = typeof value === "number" ? value : typeof value === "string" && /^\d+(?:\.\d{1,2})?$/.test(value) ? Number(value) : Number.NaN;
  if (!Number.isFinite(candidate) || candidate < 0 || candidate > 1_000_000 || Math.abs(candidate * 100 - Math.round(candidate * 100)) > 0.000001) {
    throw new BackendError("invalid_request", `${label} must be a valid INR amount with up to two decimals.`);
  }
  return Math.round(candidate * 100);
}

function dateInput(value: unknown, label: string): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new BackendError("invalid_request", `${label} must be a valid date and time.`);
  return new Date(value).toISOString();
}

function mediaId(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new BackendError("invalid_request", `${label} is not a confirmed media reference.`);
  const direct = value.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
  const routed = value.match(/^\/api\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i);
  const id = direct?.[1] ?? routed?.[1];
  if (!id) throw new BackendError("invalid_request", `${label} must reference confirmed seller media.`);
  return id.toLowerCase();
}

function safeSearch(value: string | null): string {
  if (!value) return "";
  if (value.length > 80) throw new BackendError("invalid_request", "Search text is too long.");
  const cleaned = value.replace(/[%_,()\\"*]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned;
}

function rpcFailure(result: Row | null, fallback: string): never {
  const code: BackendErrorCode = result?.error === "conflict" ? "conflict" : result?.error === "slug_taken" ? "slug_taken" : result?.error === "not_found" ? "not_found" : "invalid_request";
  throw new BackendError(code, string(result?.message, fallback));
}

async function rpc(context: SellerContext, name: string, args: Row): Promise<Row> {
  const { data, error } = await context.client.rpc(name, args);
  if (error) throw new BackendError("service_unavailable", "The seller change could not be confirmed.", { cause: error });
  const result = data && typeof data === "object" && !Array.isArray(data) ? data as Row : null;
  if (!result?.ok) rpcFailure(result, "The seller change could not be confirmed.");
  return result;
}

async function mediaMap(context: SellerContext, ids: unknown[]): Promise<Map<string, Row>> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string" && UUID_SOURCE.test(id)))];
  if (!unique.length) return new Map();
  const media = await rows(context.client.from("media_assets").select("id, alt, width, height, upload_status").eq("seller_id", context.seller.id).in("id", unique));
  return new Map(media.map((item) => [string(item.id), item]));
}

function mapMedia(id: unknown, media: Row | undefined, position: number): SellerMedia | null {
  if (typeof id !== "string" || !media) return null;
  return {
    id,
    name: media.alt ? string(media.alt, "Product image") : "Product image",
    url: `/api/media/${id}`,
    alt: string(media.alt),
    position,
    uploadStatus: media.upload_status === "uploaded" ? "uploaded" : media.upload_status === "failed" ? "failed" : "pending",
  };
}

function mapProduct(row: Row, categoryName: string, images: SellerMedia[], options: SellerOption[], variants: SellerVariant[]): SellerProduct {
  const minor = (value: unknown) => Number(value ?? 0) / 100;
  return {
    id: string(row.id), name: string(row.name), slug: string(row.slug), description: string(row.description),
    categoryId: string(row.collection_id), categoryName, sku: string(row.sku), price: minor(row.price_minor),
    compareAtPrice: row.compare_at_price_minor === null || row.compare_at_price_minor === undefined ? null : minor(row.compare_at_price_minor),
    costPrice: row.cost_price_minor === null || row.cost_price_minor === undefined ? null : minor(row.cost_price_minor),
    currency: "INR", images, trackInventory: boolean(row.track_inventory, true), stock: number(row.stock),
    outOfStock: boolean(row.out_of_stock), options, variants, sizeChart: string(row.size_chart), attributes: string(row.attributes),
    seoTitle: string(row.seo_title), seoDescription: string(row.seo_description),
    publicationStatus: string(row.publication_status, "draft") as SellerProduct["publicationStatus"],
    createdAt: string(row.created_at) || null, updatedAt: string(row.updated_at) || null,
  };
}

async function productBundle(context: SellerContext, product: Row): Promise<SellerProduct> {
  const productId = string(product.id);
  const [category, options, variantRows, imageRows] = await Promise.all([
    product.collection_id ? one(context.client.from("store_collections").select("name").eq("id", product.collection_id).maybeSingle(), "The product category could not be loaded.") : Promise.resolve(null),
    rows(context.client.from("product_options").select("*").eq("product_id", productId).order("position")),
    rows(context.client.from("product_variants").select("*").eq("product_id", productId).order("created_at")),
    rows(context.client.from("product_images").select("media_id, position").eq("product_id", productId).order("position")),
  ]);
  const media = await mediaMap(context, imageRows.map((image) => image.media_id));
  const images = imageRows.map((image, index) => mapMedia(image.media_id, media.get(string(image.media_id)), number(image.position, index))).filter((image): image is SellerMedia => image !== null);
  const mappedOptions: SellerOption[] = options.map((option) => ({
    id: string(option.id), name: string(option.name),
    values: Array.isArray(option.values) ? option.values.filter((value: unknown): value is string => typeof value === "string").slice(0, 100) : [],
  }));
  const mappedVariants: SellerVariant[] = variantRows.map((variant) => ({
    id: string(variant.id), label: string(variant.label, "Standard"),
    combination: variant.options && typeof variant.options === "object" && !Array.isArray(variant.options)
      ? Object.fromEntries(Object.entries(variant.options as Row).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {},
    sku: string(variant.sku), price: Number(variant.price_minor ?? product.price_minor ?? 0) / 100,
    stock: typeof variant.stock === "number" ? variant.stock : number(product.stock), archived: boolean(variant.archived),
  }));
  return mapProduct(product, category ? string(category.name) : "", images, mappedOptions, mappedVariants);
}

export async function getSellerProduct(value: unknown): Promise<SellerProduct> {
  const context = await sellerContext();
  const id = uuid(value, "Product id");
  const store = await requireStore(context);
  const product = await one(context.client.from("products").select("*").eq("id", id).eq("store_id", store.id).maybeSingle(), "The product could not be loaded.");
  if (!product) throw new BackendError("not_found", "Product not found.");
  return productBundle(context, product);
}

export async function listSellerProducts(searchParams: URLSearchParams): Promise<SellerList<SellerProductListItem>> {
  const context = await sellerContext();
  const store = await storeRow(context);
  const { page, pageSize, from, to } = pagination(searchParams);
  if (!store) return paginationResult([], page, pageSize, 0);
  let query = context.client.from("products").select("*", { count: "exact" }).eq("store_id", store.id);
  const search = safeSearch(searchParams.get("search"));
  if (search) query = query.or(`name.ilike.*${search}*,sku.ilike.*${search}*`);
  const status = searchParams.get("status");
  if (status) {
    if (!PUBLICATION.has(status)) throw new BackendError("invalid_request", "Invalid publication filter.");
    query = query.eq("publication_status", status);
  }
  const category = searchParams.get("category");
  if (category) query = query.eq("collection_id", uuid(category, "Category id"));
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Products could not be loaded.", { cause: error });
  const productRows = (data ?? []) as Row[];
  const ids = productRows.map((product) => string(product.id));
  const [categories, imageRows, variantRows] = await Promise.all([
    rows(context.client.from("store_collections").select("id, name").eq("store_id", store.id)),
    ids.length ? rows(context.client.from("product_images").select("product_id, media_id, position").in("product_id", ids).order("position")) : Promise.resolve([]),
    ids.length ? rows(context.client.from("product_variants").select("product_id").in("product_id", ids)) : Promise.resolve([]),
  ]);
  const categoryNames = new Map(categories.map((category) => [string(category.id), string(category.name)]));
  const media = await mediaMap(context, imageRows.map((image) => image.media_id));
  const items: SellerProductListItem[] = productRows.map((product) => {
    const productId = string(product.id);
    const first = imageRows.find((image) => string(image.product_id) === productId);
    const mediaRow = first ? media.get(string(first.media_id)) : undefined;
    return {
      id: productId, name: string(product.name), slug: string(product.slug), sku: string(product.sku),
      price: Number(product.price_minor ?? 0) / 100, categoryName: categoryNames.get(string(product.collection_id)) ?? "",
      stock: number(product.stock), outOfStock: boolean(product.out_of_stock), publicationStatus: string(product.publication_status, "draft") as SellerProduct["publicationStatus"],
      imageUrl: first && mediaRow ? `/api/media/${string(first.media_id)}` : null,
      variantCount: variantRows.filter((variant) => string(variant.product_id) === productId).length,
    };
  });
  return paginationResult(items, page, pageSize, count ?? items.length);
}

function normalizeProduct(input: unknown): Row {
  const body = record(input);
  const attributes = optionalText(body.attributes, "Attributes", 3000);
  const imagesValue = body.images === undefined ? [] : body.images;
  if (!Array.isArray(imagesValue) || imagesValue.length > 20) throw new BackendError("invalid_request", "A product can have at most 20 images.");
  const images = imagesValue.map((value, index) => {
    const image = record(value);
    const id = mediaId(image.id ?? image.url, "Product image");
    if (!id) throw new BackendError("invalid_request", "Upload product media before saving.");
    if (image.uploadStatus !== undefined && image.uploadStatus !== "uploaded") throw new BackendError("invalid_request", "Only confirmed media can be saved.");
    return { id, position: integerInput(image.position, "Image position", index, 0, 1000), alt: optionalText(image.alt, "Image alt text", 500) };
  });
  if (new Set(images.map((image) => image.id)).size !== images.length) throw new BackendError("invalid_request", "Duplicate product media is not allowed.");
  const optionsValue = body.options === undefined ? [] : body.options;
  if (!Array.isArray(optionsValue) || optionsValue.length > 20) throw new BackendError("invalid_request", "A product can have at most 20 options.");
  const options = optionsValue.map((value, index) => {
    const option = record(value);
    const values = option.values;
    if (!Array.isArray(values) || values.length > 100 || values.some((item) => typeof item !== "string" || item.trim().length > 120)) throw new BackendError("invalid_request", "Invalid product option values.");
    return { name: text(option.name, "Option name", 120, true), values: values.map((item) => item.trim()).filter(Boolean), position: integerInput(option.position, "Option position", index, 0, 1000) };
  });
  const variantsValue = body.variants === undefined ? [] : body.variants;
  if (!Array.isArray(variantsValue) || variantsValue.length > 100) throw new BackendError("invalid_request", "A product can have at most 100 variants.");
  const productPrice = inrMinor(body.price, "Price", 0)!;
  const variants = variantsValue.map((value) => {
    const variant = record(value);
    const id = variant.id && UUID_SOURCE.test(string(variant.id)) ? uuid(variant.id, "Variant id") : null;
    const combination = variant.combination ?? variant.options ?? {};
    if (!combination || typeof combination !== "object" || Array.isArray(combination)) throw new BackendError("invalid_request", "Invalid variant combination.");
    const combinationRecord = combination as Row;
    if (Object.entries(combinationRecord).some(([, item]) => typeof item !== "string" || item.length > 120)) throw new BackendError("invalid_request", "Invalid variant combination.");
    return {
      ...(id ? { id } : {}), label: text(variant.label, "Variant label", 160, true), sku: optionalText(variant.sku, "Variant SKU", 120),
      priceMinor: String(inrMinor(variant.price ?? variant.priceMinor, "Variant price", productPrice / 100)!),
      stock: integerInput(variant.stock, "Variant stock", 0, 0, 1_000_000), archived: boolInput(variant.archived, "Variant archived"),
      // The option keys are validated by the RPC against the normalized option set.
      combination: combinationRecord,
    };
  });
  const publicationStatus = string(body.publicationStatus, "draft");
  if (!PUBLICATION.has(publicationStatus)) throw new BackendError("invalid_request", "Invalid publication status.");
  return {
    name: text(body.name, "Product name", 160, true), slug: optionalText(body.slug, "Product slug", 160).toLowerCase(),
    description: optionalText(body.description, "Description", 5000), categoryId: uuid(body.categoryId, "Category id"), sku: optionalText(body.sku, "SKU", 120),
    priceMinor: String(productPrice), compareAtPriceMinor: inrMinor(body.compareAtPrice, "Compare-at price") === null ? null : String(inrMinor(body.compareAtPrice, "Compare-at price")),
    costPriceMinor: inrMinor(body.costPrice, "Cost price") === null ? null : String(inrMinor(body.costPrice, "Cost price")),
    images, options, variants, trackInventory: boolInput(body.trackInventory, "Track inventory", true),
    stock: integerInput(body.stock, "Stock", 0), outOfStock: boolInput(body.outOfStock, "Out of stock"),
    sizeChart: optionalText(body.sizeChart, "Size chart", 5000), attributes, details: attributes ? [attributes] : [],
    seoTitle: optionalText(body.seoTitle, "SEO title", 200), seoDescription: optionalText(body.seoDescription, "SEO description", 500), publicationStatus,
  };
}

export async function saveSellerProduct(input: unknown, idValue: unknown, keyValue: unknown): Promise<SellerProduct> {
  const context = await sellerContext();
  const id = idValue === undefined || idValue === null || idValue === "" ? null : uuid(idValue, "Product id");
  const payload = normalizeProduct(input);
  const idempotencyKey = key(keyValue);
  const result = await rpc(context, "beevo_save_seller_product", {
    p_seller_id: context.seller.id, p_product_id: id, p_payload: payload,
    p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload),
  });
  const productId = uuid(result.productId, "Saved product id");
  return getSellerProduct(productId);
}

function normalizeCategory(input: unknown, existing?: SellerCategory): Row {
  const body = record(input);
  const merged = { ...existing, ...body };
  const position = integerInput(merged.position, "Category position", 0, 0, 1_000_000);
  return {
    name: text(merged.name, "Category name", 120, true), slug: optionalText(merged.slug, "Category slug", 120).toLowerCase(),
    description: optionalText(merged.description, "Description", 2000), position, archived: boolInput(merged.archived, "Archived", false),
  };
}

export async function getSellerCategory(value: unknown): Promise<SellerCategory> {
  const context = await sellerContext();
  const id = uuid(value, "Category id");
  const store = await requireStore(context);
  const category = await one(context.client.from("store_collections").select("*").eq("id", id).eq("store_id", store.id).maybeSingle(), "The category could not be loaded.");
  if (!category) throw new BackendError("not_found", "Category not found.");
  const { count, error } = await context.client.from("products").select("id", { count: "exact", head: true }).eq("collection_id", id);
  if (error) throw new BackendError("service_unavailable", "The category product count could not be loaded.", { cause: error });
  return { id, name: string(category.name), slug: string(category.slug), description: string(category.description), position: number(category.position), archived: boolean(category.archived), productCount: count ?? 0 };
}

export async function listSellerCategories(searchParams: URLSearchParams): Promise<SellerList<SellerCategory>> {
  const context = await sellerContext();
  const store = await storeRow(context);
  const { page, pageSize, from, to } = pagination(searchParams);
  if (!store) return paginationResult([], page, pageSize, 0);
  const { data, error, count } = await context.client.from("store_collections").select("*", { count: "exact" }).eq("store_id", store.id).order("position").range(from, to);
  if (error) throw new BackendError("service_unavailable", "Categories could not be loaded.", { cause: error });
  const categoryRows = (data ?? []) as Row[];
  const productRows = await rows(context.client.from("products").select("id, collection_id").eq("store_id", store.id).limit(10000));
  if (productRows.length >= 10000) throw new BackendError("service_unavailable", "The category ledger is too large to aggregate safely.");
  const items = categoryRows.map((category) => ({
    id: string(category.id), name: string(category.name), slug: string(category.slug), description: string(category.description),
    position: number(category.position), archived: boolean(category.archived),
    productCount: productRows.filter((product) => string(product.collection_id) === string(category.id)).length,
  }));
  return paginationResult(items, page, pageSize, count ?? items.length);
}

export async function saveSellerCategory(input: unknown, idValue: unknown, keyValue: unknown): Promise<SellerCategory> {
  const context = await sellerContext();
  const id = idValue === undefined || idValue === null || idValue === "" ? null : uuid(idValue, "Category id");
  let existing: SellerCategory | undefined;
  if (id) existing = await getSellerCategory(id);
  const payload = normalizeCategory(input, existing);
  const idempotencyKey = key(keyValue);
  const result = await rpc(context, "beevo_save_seller_category", {
    p_seller_id: context.seller.id, p_category_id: id, p_payload: payload,
    p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload),
  });
  return getSellerCategory(uuid(result.categoryId, "Saved category id"));
}

export async function reorderSellerCategory(input: unknown, keyValue: unknown): Promise<SellerCategory> {
  const context = await sellerContext();
  const body = record(input);
  const id = uuid(body.id, "Category id");
  const direction = string(body.direction);
  if (direction !== "up" && direction !== "down") throw new BackendError("invalid_request", "Choose a valid category direction.");
  const payload = { id, direction };
  const idempotencyKey = key(keyValue);
  await rpc(context, "beevo_reorder_seller_category", {
    p_seller_id: context.seller.id, p_category_id: id, p_direction: direction,
    p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload),
  });
  return getSellerCategory(id);
}

function discountStatus(row: Row): SellerDiscount["status"] {
  if (!boolean(row.active, true)) return "disabled";
  const now = Date.now();
  if (Date.parse(string(row.ends_at)) <= now) return "expired";
  if (Date.parse(string(row.starts_at)) > now) return "scheduled";
  return "active";
}

function mapDiscount(row: Row, targets: Row[]): SellerDiscount {
  return {
    id: string(row.id), code: string(row.code), name: string(row.name), ruleDescription: string(row.rule_description),
    scope: string(row.scope) as SellerDiscount["scope"], discountType: string(row.discount_type) as SellerDiscount["discountType"],
    discountValue: Number(row.discount_value), targetIds: targets.map((target) => string(target.target_id)),
    startsAt: string(row.starts_at), endsAt: string(row.ends_at), usageLimit: Number(row.usage_limit), usageCount: Number(row.usage_count),
    active: boolean(row.active, true), status: discountStatus(row),
  };
}

async function discountBundle(context: SellerContext, row: Row): Promise<SellerDiscount> {
  const targets = await rows(context.client.from("seller_discount_targets").select("target_id").eq("discount_id", row.id));
  return mapDiscount(row, targets);
}

export async function getSellerDiscount(value: unknown): Promise<SellerDiscount> {
  const context = await sellerContext();
  const store = await requireStore(context);
  const row = await one(context.client.from("seller_discounts").select("*").eq("id", uuid(value, "Discount id")).eq("store_id", store.id).maybeSingle(), "The discount could not be loaded.");
  if (!row) throw new BackendError("not_found", "Discount not found.");
  return discountBundle(context, row);
}

export async function listSellerDiscounts(searchParams: URLSearchParams): Promise<SellerList<SellerDiscount>> {
  const context = await sellerContext();
  const store = await storeRow(context);
  const { page, pageSize, from, to } = pagination(searchParams);
  if (!store) return paginationResult([], page, pageSize, 0);
  const { data, error, count } = await context.client.from("seller_discounts").select("*", { count: "exact" }).eq("store_id", store.id).order("created_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Discounts could not be loaded.", { cause: error });
  const discountRows = (data ?? []) as Row[];
  const ids = discountRows.map((row) => string(row.id));
  const targets = ids.length ? await rows(context.client.from("seller_discount_targets").select("discount_id, target_id").in("discount_id", ids)) : [];
  const items = discountRows.map((row) => mapDiscount(row, targets.filter((target) => string(target.discount_id) === string(row.id))));
  return paginationResult(items, page, pageSize, count ?? items.length);
}

function normalizeDiscount(input: unknown, existing?: SellerDiscount): Row {
  const body = record(input);
  const merged = { ...existing, ...body };
  const scope = string(merged.scope);
  if (scope !== "products" && scope !== "categories") throw new BackendError("invalid_request", "Choose a product or category discount scope.");
  const discountType = string(merged.discountType);
  if (discountType !== "percent" && discountType !== "fixed") throw new BackendError("invalid_request", "Choose a bounded discount calculation.");
  const discountValue = Number(merged.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0 || discountValue > 1_000_000 || (discountType === "percent" && discountValue > 100)) throw new BackendError("invalid_request", "Invalid discount value.");
  if (!Array.isArray(merged.targetIds) || merged.targetIds.length < 1 || merged.targetIds.length > 50) throw new BackendError("invalid_request", "Choose between 1 and 50 discount targets.");
  const targetIds = [...new Set(merged.targetIds.map((value) => uuid(typeof value === "object" && value !== null ? (value as Row).id : value, "Discount target id")))];
  const usageLimit = integerInput(merged.usageLimit, "Usage limit", 0, 1, 1_000_000);
  const startsAt = dateInput(merged.startsAt, "Discount start");
  const endsAt = dateInput(merged.endsAt, "Discount end");
  if (Date.parse(endsAt) <= Date.parse(startsAt)) throw new BackendError("invalid_request", "The discount end must be after its start.");
  const code = text(merged.code, "Discount code", 40, true).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code)) throw new BackendError("invalid_request", "Invalid discount code.");
  return {
    code, name: text(merged.name, "Discount name", 120, true), ruleDescription: optionalText(merged.ruleDescription, "Rule description", 2000),
    scope, discountType, discountValue, targetIds: targetIds.map((id) => ({ id })), startsAt, endsAt, usageLimit,
    active: boolInput(merged.active, "Active", true),
  };
}

export async function saveSellerDiscount(input: unknown, idValue: unknown, keyValue: unknown): Promise<SellerDiscount> {
  const context = await sellerContext();
  const id = idValue === undefined || idValue === null || idValue === "" ? null : uuid(idValue, "Discount id");
  const existing = id ? await getSellerDiscount(id) : undefined;
  const payload = normalizeDiscount(input, existing);
  const idempotencyKey = key(keyValue);
  const result = await rpc(context, "beevo_save_seller_discount", {
    p_seller_id: context.seller.id, p_discount_id: id, p_payload: payload,
    p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload),
  });
  return getSellerDiscount(uuid(result.discountId, "Saved discount id"));
}

export async function listSellerDiscountUsage(value: unknown, searchParams: URLSearchParams): Promise<SellerList<SellerDiscountUsage>> {
  const context = await sellerContext();
  const discount = await getSellerDiscount(value);
  const { page, pageSize, from, to } = pagination(searchParams);
  const { data, error, count } = await context.client.from("seller_discount_usages").select("*", { count: "exact" }).eq("discount_id", discount.id).order("applied_at", { ascending: false }).range(from, to);
  if (error) throw new BackendError("service_unavailable", "Discount usage could not be loaded.", { cause: error });
  const items = ((data ?? []) as Row[]).map((row) => ({ id: string(row.id), orderReference: string(row.order_reference), appliedAt: string(row.applied_at), discountAmount: Number(row.discount_amount_minor) / 100, status: string(row.status) }));
  return paginationResult(items, page, pageSize, count ?? items.length);
}

function normalizeStore(input: unknown): Row {
  const body = record(input);
  const brand = body.brand === undefined ? {} : record(body.brand);
  const logoMediaId = mediaId(body.logoMediaId ?? body.logoUrl, "Store logo");
  const phone = normalizeIndianNumber(text(body.whatsappNumber, "WhatsApp number", 30, true));
  if (!/^[6-9]\d{9}$/.test(phone)) throw new BackendError("invalid_request", "Enter a valid Indian WhatsApp number.");
  const email = optionalText(body.businessEmail, "Business email", 254).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BackendError("invalid_request", "Enter a valid business email.");
  const category = string(body.category, "other-physical");
  if (!PHYSICAL_CATEGORIES.has(category)) throw new BackendError("invalid_request", "Choose a physical-product category.");
  const publicationStatus = string(body.publicationStatus, "draft");
  if (!PUBLICATION.has(publicationStatus)) throw new BackendError("invalid_request", "Invalid store publication status.");
  const primaryColor = string(brand.primaryColor ?? body.primaryColor, "#052e21");
  const accentColor = string(brand.accentColor ?? body.accentColor, "#b8f135");
  if (!/^#[0-9a-fA-F]{6}$/.test(primaryColor) || !/^#[0-9a-fA-F]{6}$/.test(accentColor)) throw new BackendError("invalid_request", "Brand colours must be six-digit hex values.");
  return {
    slug: text(body.slug, "Store slug", 48, true).toLowerCase(), displayName: text(body.displayName, "Store name", 120, true),
    description: optionalText(body.description, "Description", 2000), tagline: optionalText(body.tagline, "Tagline", 200), category,
    ...(logoMediaId ? { logoMediaId } : {}), whatsappNumber: phone, businessEmail: email, businessPhone: optionalText(body.businessPhone, "Business phone", 30),
    announcement: optionalText(body.announcement, "Announcement", 1000), returnsPolicy: optionalText(body.returnsPolicy, "Returns policy", 5000),
    termsPolicy: optionalText(body.termsPolicy, "Terms policy", 5000), shippingPolicy: optionalText(body.shippingPolicy, "Shipping policy", 5000),
    dispatchInfo: optionalText(body.dispatchInfo, "Dispatch information", 2000), deliveryInfo: optionalText(body.deliveryInfo, "Delivery information", 2000),
    shippingCharges: optionalText(body.shippingCharges, "Shipping charges", 1000), publicationStatus, primaryColor, accentColor,
  };
}

function mapStore(row: Row, logo: Row | undefined): SellerStore {
  return {
    slug: string(row.slug), displayName: string(row.display_name), description: string(row.description), logoUrl: row.logo_media_id && logo ? `/api/media/${string(row.logo_media_id)}` : null,
    announcement: string(row.announcement), whatsappCountryCode: "+91", whatsappNumber: string(row.whatsapp_number), businessEmail: string(row.business_email), businessPhone: string(row.business_phone),
    returnsPolicy: string(row.returns_policy), termsPolicy: string(row.terms_policy), shippingPolicy: string(row.shipping_policy), dispatchInfo: string(row.dispatch_info), deliveryInfo: string(row.delivery_info), shippingCharges: string(row.shipping_charges),
    publicationStatus: string(row.publication_status, "draft") as SellerStore["publicationStatus"],
    brand: { primaryColor: string(row.brand_primary_color, "#052e21"), accentColor: string(row.brand_accent_color, "#b8f135"), font: "plus-jakarta-sans" },
  };
}

export async function getSellerStore(): Promise<SellerStore | null> {
  const context = await sellerContext();
  const store = await storeRow(context);
  if (!store) return null;
  const logo = store.logo_media_id ? await one(context.client.from("media_assets").select("id").eq("id", store.logo_media_id).eq("seller_id", context.seller.id).maybeSingle(), "The store logo could not be loaded.") : null;
  return mapStore(store, logo ?? undefined);
}

export async function saveSellerStore(input: unknown, keyValue: unknown): Promise<SellerStore> {
  const context = await sellerContext();
  const body = record(input);
  const existing = await storeRow(context);
  const existingInput: Row = existing ? {
    slug: existing.slug, displayName: existing.display_name, description: existing.description,
    tagline: existing.tagline, category: existing.category,
    logoUrl: typeof existing.logo_media_id === "string" ? `/api/media/${existing.logo_media_id}` : null,
    whatsappNumber: existing.whatsapp_number, businessEmail: existing.business_email, businessPhone: existing.business_phone,
    announcement: existing.announcement, returnsPolicy: existing.returns_policy, termsPolicy: existing.terms_policy,
    shippingPolicy: existing.shipping_policy, dispatchInfo: existing.dispatch_info, deliveryInfo: existing.delivery_info,
    shippingCharges: existing.shipping_charges, publicationStatus: existing.publication_status,
    primaryColor: existing.brand_primary_color, accentColor: existing.brand_accent_color,
  } : {};
  // The dashboard contract intentionally omits category/tagline. Merge only
  // omitted values from the durable row; explicit browser fields still win.
  const payload = normalizeStore({ ...existingInput, ...body });
  const idempotencyKey = key(keyValue);
  await rpc(context, "beevo_save_seller_store", {
    p_seller_id: context.seller.id, p_payload: payload, p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload),
  });
  const store = await getSellerStore();
  if (!store) throw new BackendError("service_unavailable", "The saved store could not be confirmed.");
  return store;
}

function notificationPreferences(value: unknown): Row {
  const preferences = value === undefined ? {} : record(value);
  const result = {
    newOrder: boolInput(preferences.newOrder, "New-order notifications", false),
    orderUpdates: boolInput(preferences.orderUpdates, "Order-update notifications", false),
    sound: boolInput(preferences.sound, "Notification sound", false),
  };
  if (result.sound && !result.newOrder) throw new BackendError("invalid_request", "Sound requires new-order notifications.");
  return result;
}

export async function getSellerAccount(): Promise<SellerAccount> {
  const context = await sellerContext();
  const seller = await one(context.client.from("sellers").select("*").eq("id", context.seller.id).maybeSingle(), "The seller account could not be loaded.");
  if (!seller) throw new BackendError("not_found", "Seller account not found.");
  const avatar = seller.avatar_media_id ? await one(context.client.from("media_assets").select("id").eq("id", seller.avatar_media_id).eq("seller_id", context.seller.id).maybeSingle(), "The profile photo could not be loaded.") : null;
  const preferences = seller.notification_preferences && typeof seller.notification_preferences === "object" ? seller.notification_preferences as Row : {};
  return {
    name: string(seller.name), email: string(context.user.email, context.seller.email), emailVerified: Boolean(context.user.email_confirmed_at),
    avatarUrl: avatar ? `/api/media/${string(seller.avatar_media_id)}` : null,
    notificationPreferences: { newOrder: boolean(preferences.newOrder), orderUpdates: boolean(preferences.orderUpdates), sound: boolean(preferences.sound) },
  };
}

export async function saveSellerAccount(input: unknown, keyValue: unknown, notificationsOnly = false): Promise<SellerAccount> {
  const context = await sellerContext();
  const body = record(input);
  if (!notificationsOnly && body.email !== undefined && string(body.email).trim().toLowerCase() !== string(context.user.email).toLowerCase()) {
    throw new BackendError("conflict", "Email changes require the verified account recovery flow; no email change was made.");
  }
  const payload: Row = notificationsOnly ? { notificationPreferences: notificationPreferences(body.notificationPreferences) } : {
    name: text(body.name, "Name", 120, true), avatarMediaId: mediaId(body.avatarMediaId ?? body.avatarUrl, "Profile photo"),
  };
  const idempotencyKey = key(keyValue);
  await rpc(context, "beevo_save_seller_account", { p_seller_id: context.seller.id, p_payload: payload, p_idempotency_key: idempotencyKey, p_request_hash: payloadHash(payload) });
  return getSellerAccount();
}

export async function getSellerSecurity(): Promise<{ emailVerified: boolean; passwordChangedAt: string | null; activeSessions: Array<{ id: string; label: string; lastActiveAt: string }> }> {
  const context = await sellerContext();
  const metadata = context.user.user_metadata && typeof context.user.user_metadata === "object" ? context.user.user_metadata as Row : {};
  const passwordChangedAt = typeof metadata.password_changed_at === "string" && Number.isFinite(Date.parse(metadata.password_changed_at)) ? metadata.password_changed_at : null;
  // Supabase Auth does not expose a safe cross-device session inventory here.
  // Return an explicit empty list rather than inventing sessions.
  return { emailVerified: Boolean(context.user.email_confirmed_at), passwordChangedAt, activeSessions: [] };
}

export async function getSellerOrderRecord(value: unknown) {
  const context = await sellerContext();
  return getSellerOrder(context.client, context.seller.id, uuid(value, "Order id"));
}

export async function listSellerOrderRecords(searchParams: URLSearchParams) {
  const context = await sellerContext();
  const { page, pageSize } = pagination(searchParams);
  return listSellerOrders(context.client, context.seller.id, page, pageSize, safeSearch(searchParams.get("search")), searchParams.get("status") ?? "");
}

export async function changeSellerOrderStatus(value: unknown, input: unknown, keyValue: unknown) {
  const context = await sellerContext();
  const body = record(input);
  const status = string(body.status);
  if (!ORDER_STATUSES.has(status)) throw new BackendError("invalid_request", "Invalid order status.");
  return updateSellerOrderStatus(context.client, context.seller.id, uuid(value, "Order id"), { status, note: optionalText(body.note, "Status note", 1000) }, key(keyValue));
}

export async function addSellerOrderPayment(value: unknown, input: unknown, keyValue: unknown) {
  const context = await sellerContext();
  return recordSellerPayment(context.client, context.seller.id, uuid(value, "Order id"), input, key(keyValue));
}

export { sellerContext, storeRow, mediaId, mapStore, normalizeStore };
