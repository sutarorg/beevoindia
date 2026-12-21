import type {
  Store,
  StoreCategory,
  StoreCollection,
  StoreImage,
  StoreOption,
  StoreProduct,
  StoreVariant,
} from "@/lib/store/contracts";
import { getShowcaseStore } from "@/lib/store/showcase";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "./config";
import { BackendError } from "./errors";
import { createAdminClient, type DbClient } from "./supabase";

const CATEGORIES = new Set<StoreCategory>(["clothing", "jewellery", "home", "beauty", "handmade", "food", "other-physical"]);
const FALLBACK_HERO: StoreImage = { src: "/images/og-beevo.webp", alt: "BEEVO independent store", width: 1200, height: 630 };

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function boolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function mediaImage(row: Record<string, unknown> | undefined): StoreImage | null {
  if (!row || typeof row.id !== "string" || typeof row.width !== "number" || typeof row.height !== "number") return null;
  return {
    src: `/api/media/${row.id}`,
    alt: text(row.alt, "Product image"),
    width: row.width,
    height: row.height,
  };
}

async function rows<T = Record<string, unknown>>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new BackendError("service_unavailable", "The public catalogue could not be loaded.", { cause: error });
  return data ?? [];
}

/** Server-only public DTO mapping. Storage keys, seller contact fields, drafts,
 * and private customer data are never included in this object. */
export async function getServerStore(slug: string): Promise<Store | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const client: DbClient = createAdminClient();
  const { data: store, error } = await client.from("stores").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The store could not be loaded.", { cause: error });
  if (!store || store.publication_status !== "published" || store.lifecycle_status !== "active") return null;
  const { data: seller, error: sellerError } = await client.from("sellers").select("id, lifecycle_status").eq("id", store.seller_id).maybeSingle();
  if (sellerError) throw new BackendError("service_unavailable", "The store owner could not be verified.", { cause: sellerError });
  if (!seller || seller.lifecycle_status !== "active") return null;
  const { data: subscription, error: subscriptionError } = await client.from("seller_subscriptions").select("status, ends_at").eq("seller_id", store.seller_id).maybeSingle();
  if (subscriptionError) throw new BackendError("service_unavailable", "The store entitlement could not be verified.", { cause: subscriptionError });
  const entitled = subscription && ["active", "manual_grant"].includes(subscription.status) && subscription.ends_at && Date.parse(subscription.ends_at) > Date.now();
  if (!entitled) return null;

  const [collections, products] = await Promise.all([
    rows(client.from("store_collections").select("id, slug, name, description, position").eq("store_id", store.id).eq("archived", false).order("position")),
    rows(client.from("products").select("*").eq("store_id", store.id).eq("publication_status", "published").order("created_at")),
  ]);
  const productIds = products.map((product) => product.id as string).filter(Boolean);
  const [options, variants, productImages] = productIds.length ? await Promise.all([
    rows(client.from("product_options").select("*").in("product_id", productIds).order("position")),
    rows(client.from("product_variants").select("*").in("product_id", productIds).eq("archived", false).order("created_at")),
    rows(client.from("product_images").select("product_id, media_id, position").in("product_id", productIds).order("position")),
  ]) : [[], [], []] as const;
  const mediaIds = [...new Set([
    ...(store.logo_media_id ? [store.logo_media_id as string] : []),
    ...productImages.map((image) => image.media_id as string).filter(Boolean),
  ])];
  const mediaRows = mediaIds.length
    ? await rows(client.from("media_assets").select("id, alt, width, height").in("id", mediaIds).eq("seller_id", store.seller_id))
    : [];
  const media = new Map(mediaRows.map((row) => [row.id as string, row]));
  const collectionById = new Map(collections.map((collection) => [collection.id as string, collection]));

  const publicProducts: StoreProduct[] = products.map((product) => {
    const productOptions: StoreOption[] = options
      .filter((option) => option.product_id === product.id)
      .map((option) => ({ id: String(option.id), name: text(option.name), values: stringArray(option.values) }));
    const productVariants: StoreVariant[] = variants
      .filter((variant) => variant.product_id === product.id)
      .map((variant) => {
        const stock = typeof variant.stock === "number" ? variant.stock : null;
        const unavailable = boolean(product.out_of_stock) || (boolean(product.track_inventory, true) && stock === 0);
        const availability = unavailable ? "unavailable" : boolean(product.track_inventory, true) && stock === null ? "unknown" : "available";
        return {
          id: String(variant.id),
          label: text(variant.label, "Standard"),
          options: stringRecord(variant.options),
          priceMinor: number(variant.price_minor, number(product.price_minor)),
          availability,
        };
      });
    const images = productImages
      .filter((image) => image.product_id === product.id)
      .sort((a, b) => number(a.position) - number(b.position))
      .map((image) => mediaImage(media.get(image.media_id as string)))
      .filter((image): image is StoreImage => image !== null);
    const collection = product.collection_id ? collectionById.get(product.collection_id as string) : undefined;
    const details = stringArray(product.details);
    if (text(product.attributes) && !details.includes(text(product.attributes))) details.push(text(product.attributes));
    return {
      id: String(product.id),
      slug: text(product.slug),
      name: text(product.name),
      description: text(product.description),
      details,
      collectionSlug: collection ? text(collection.slug, "everyday") : "everyday",
      images,
      priceMinor: number(product.price_minor),
      currency: "INR",
      options: productOptions,
      variants: productVariants,
      serverBacked: true,
    };
  });

  const publicCollections: StoreCollection[] = collections.map((collection) => ({
    id: String(collection.id),
    slug: text(collection.slug),
    name: text(collection.name),
    description: text(collection.description),
  }));
  const logo = mediaImage(media.get(store.logo_media_id as string));
  const firstImage = publicProducts.flatMap((product) => product.images)[0] ?? null;
  const category = CATEGORIES.has(store.category as StoreCategory) ? store.category as StoreCategory : "other-physical";
  return {
    slug: text(store.slug),
    name: text(store.display_name),
    tagline: text(store.tagline, text(store.description, "Independent physical-product store")),
    description: text(store.description),
    category,
    heroImage: logo ?? firstImage ?? FALLBACK_HERO,
    collections: publicCollections,
    products: publicProducts,
    source: "server",
    serverBacked: true,
  };
}

/** Fixture slugs always resolve to isolated showcase data and can never be
 * replaced by a production seller record with the same slug. */
export async function resolveStore(slug: string): Promise<Store | undefined> {
  const showcase = getShowcaseStore(slug);
  if (showcase) return showcase;
  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) return undefined;
  return (await getServerStore(slug)) ?? undefined;
}

export async function resolveProduct(storeSlug: string, productSlug: string) {
  const store = await resolveStore(storeSlug);
  return store?.products.find((product) => product.slug === productSlug);
}

export async function resolveCollection(storeSlug: string, collectionSlug: string) {
  const store = await resolveStore(storeSlug);
  const collection = store?.collections.find((candidate) => candidate.slug === collectionSlug);
  return store && collection ? { store, collection } : undefined;
}
