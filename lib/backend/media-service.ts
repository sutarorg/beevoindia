import { BackendError } from "./errors";
import { createAdminClient, createUserClient, requireVerifiedSeller, type DbClient } from "./supabase";
import { downloadPrivateImage, type PrivateImageDownload } from "./storage";

type MediaRow = {
  id: string;
  seller_id: string;
  storage_key: string;
  mime_type: string;
  upload_status: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function notFound(): never {
  throw new BackendError("not_found", "Media not found.");
}

async function mediaRow(client: DbClient, id: string): Promise<MediaRow | null> {
  const { data, error } = await client.from("media_assets").select("id, seller_id, storage_key, mime_type, upload_status").eq("id", id).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "Media could not be loaded.");
  return data as MediaRow | null;
}

async function entitledStore(client: DbClient, storeId: string, sellerId: string): Promise<boolean> {
  const { data: store, error } = await client.from("stores").select("id, seller_id").eq("id", storeId).eq("seller_id", sellerId).eq("publication_status", "published").eq("lifecycle_status", "active").maybeSingle();
  if (error) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
  if (!store) return false;
  const { data: seller, error: sellerError } = await client.from("sellers").select("id").eq("id", sellerId).eq("lifecycle_status", "active").maybeSingle();
  if (sellerError) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
  if (!seller) return false;
  const { data: subscription, error: subscriptionError } = await client.from("seller_subscriptions").select("id").eq("seller_id", sellerId).in("status", ["active", "manual_grant"]).gt("ends_at", new Date().toISOString()).maybeSingle();
  if (subscriptionError) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
  return Boolean(subscription);
}

async function publiclyEligible(client: DbClient, media: MediaRow): Promise<boolean> {
  // A media id is public only when it is currently attached to a published,
  // active, entitled store. Draft logos, avatars, and unattached uploads stay
  // private even when their UUID is known.
  const { data: logoStores, error: logoError } = await client.from("stores").select("id").eq("logo_media_id", media.id).eq("seller_id", media.seller_id).eq("publication_status", "published").eq("lifecycle_status", "active").limit(20);
  if (logoError) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
  for (const store of logoStores ?? []) {
    if (await entitledStore(client, store.id, media.seller_id)) return true;
  }
  const { data: images, error: imageError } = await client.from("product_images").select("product_id").eq("media_id", media.id).limit(100);
  if (imageError) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
  for (const image of images ?? []) {
    const { data: product, error: productError } = await client.from("products").select("id, store_id").eq("id", image.product_id).eq("publication_status", "published").maybeSingle();
    if (productError) throw new BackendError("service_unavailable", "Media eligibility could not be checked.");
    if (product && await entitledStore(client, product.store_id, media.seller_id)) return true;
  }
  return false;
}

async function ownerCanRead(id: string, sellerId: string): Promise<boolean> {
  try {
    const client = await createUserClient();
    const { seller } = await requireVerifiedSeller(client);
    if (seller.id !== sellerId) return false;
    const { data, error } = await client.from("media_assets").select("id").eq("id", id).eq("seller_id", seller.id).maybeSingle();
    if (error) throw new BackendError("service_unavailable", "Media ownership could not be checked.");
    return Boolean(data);
  } catch (error) {
    if (error instanceof BackendError && error.code === "service_unavailable") throw error;
    // Unknown, unverified, disabled, and cross-tenant identities deliberately
    // receive the same not-found result as an absent private object.
    return false;
  }
}

export async function getAuthorizedMediaDownload(idValue: string): Promise<PrivateImageDownload> {
  if (!UUID.test(idValue)) notFound();
  const id = idValue.toLowerCase();
  const admin = createAdminClient();
  const media = await mediaRow(admin, id);
  if (!media || media.upload_status !== "uploaded") notFound();
  if (!await publiclyEligible(admin, media) && !await ownerCanRead(id, media.seller_id)) notFound();
  return downloadPrivateImage(media.storage_key, media.mime_type);
}
