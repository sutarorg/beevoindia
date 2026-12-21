import { createHash } from "node:crypto";
import type { SellerMedia } from "@/lib/seller/contracts";
import { BackendError } from "./errors";
import { payloadHash } from "./crypto";
import { idempotencyKey as parseIdempotencyKey, uuid } from "./validation";
import { removeStoredImage, validateAndUploadImage } from "./storage";
import { sellerContext } from "./seller-service";

export type SellerMediaKind = "product" | "store_logo" | "avatar";
type Context = Awaited<ReturnType<typeof sellerContext>>;
type MediaResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  mediaId?: string;
  replayed?: boolean;
};
type MediaResponse = SellerMedia | { logoUrl: string; mediaId: string } | { avatarUrl: string; mediaId: string };

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function fileFrom(form: FormData): File {
  const value = form.get("file");
  if (!value || typeof value === "string" || typeof value.arrayBuffer !== "function") {
    throw new BackendError("invalid_request", "Choose an image file to upload.");
  }
  return value as File;
}

function targetId(value: unknown, kind: SellerMediaKind): string | null {
  if (kind !== "product") return null;
  return uuid(value, "Product id");
}

function storageKind(kind: SellerMediaKind): string {
  return kind === "store_logo" ? "store-logo" : kind;
}

function mediaUrl(id: string): string {
  return `/api/media/${id}`;
}

function actionFor(kind: SellerMediaKind, target: string | null): string {
  return `media:${kind}:${target ?? "account"}`;
}

async function confirmedMedia(context: Context, idValue: unknown, kind: SellerMediaKind, fallbackAlt: string): Promise<MediaResponse> {
  const id = uuid(idValue, "Media id");
  const { data: media, error } = await context.client.from("media_assets").select("id, alt, upload_status").eq("id", id).eq("seller_id", context.seller.id).maybeSingle();
  if (error || !media || media.upload_status !== "uploaded") {
    throw new BackendError("reconciliation_required", "The uploaded media could not be confirmed. No catalogue change is claimed.");
  }
  const alt = typeof media.alt === "string" ? media.alt : fallbackAlt;
  if (kind === "product") {
    return { id, name: alt || "Product image", url: mediaUrl(id), alt, position: 0, uploadStatus: "uploaded" };
  }
  if (kind === "store_logo") return { logoUrl: mediaUrl(id), mediaId: id };
  return { avatarUrl: mediaUrl(id), mediaId: id };
}

export async function uploadSellerMedia(
  kind: SellerMediaKind,
  target: unknown,
  form: FormData,
  keyValue: unknown,
): Promise<MediaResponse> {
  const idempotencyKey = parseIdempotencyKey(keyValue);
  const context = await sellerContext();
  const file = fileFrom(form);
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) throw new BackendError("invalid_request", "Images must be smaller than 5 MB.");
  const targetIdValue = targetId(target, kind);
  const altValue = form.get("alt");
  const alt = (typeof altValue === "string" ? altValue.trim() : file.name.trim()).slice(0, 500);
  const contentHash = createHash("sha256").update(Buffer.from(await file.arrayBuffer())).digest("hex");
  const requestHash = payloadHash({ kind, targetId: targetIdValue, contentHash, alt });
  const action = actionFor(kind, targetIdValue);

  // Check the durable receipt before uploading. An unchanged retry returns the
  // original media id and never creates an orphaned second object.
  const { data: receipt, error: receiptError } = await context.client.from("seller_action_receipts")
    .select("request_hash, response").eq("seller_id", context.seller.id).eq("action", action).eq("action_key", idempotencyKey).maybeSingle();
  if (receiptError) throw new BackendError("service_unavailable", "The media retry could not be checked. No upload was started.");
  if (receipt) {
    if (receipt.request_hash !== requestHash) throw new BackendError("conflict", "This idempotency key was used with different media details.");
    const mediaId = receipt.response && typeof receipt.response === "object" && !Array.isArray(receipt.response)
      ? (receipt.response as Record<string, unknown>).mediaId
      : null;
    if (!mediaId) throw new BackendError("reconciliation_required", "The original media receipt is incomplete. No new upload was started.");
    return confirmedMedia(context, mediaId, kind, alt);
  }

  const uploaded = await validateAndUploadImage(context.seller.id, storageKind(kind), file);
  const payload = {
    storageKey: uploaded.storageKey,
    bucket: "beevo-private",
    mimeType: uploaded.mimeType,
    sizeBytes: uploaded.sizeBytes,
    width: uploaded.width,
    height: uploaded.height,
    alt,
  };
  const { data, error } = await context.client.rpc("beevo_attach_seller_media", {
    p_seller_id: context.seller.id,
    p_kind: kind,
    p_target_id: targetIdValue,
    p_payload: payload,
    p_idempotency_key: idempotencyKey,
    p_request_hash: requestHash,
  });
  if (error) {
    // An ambiguous failure may already have committed. Never delete the object
    // in that case; reconciliation must be able to inspect the private object.
    throw new BackendError("service_unavailable", "The media record could not be confirmed. Check the upload state before retrying.", { cause: error });
  }
  const result = data && typeof data === "object" && !Array.isArray(data) ? data as MediaResult : null;
  if (!result?.ok || !result.mediaId) {
    if (!result?.replayed) await removeStoredImage(uploaded.storageKey);
    const code = result?.error === "not_found" ? "not_found" : result?.error === "conflict" ? "conflict" : "invalid_request";
    throw new BackendError(code, result?.message || "The media record could not be saved.");
  }
  // A concurrent retry may have uploaded a second object before the RPC found
  // the first receipt. The confirmed media id is authoritative; remove only the
  // newly uploaded object, never the object attached to that receipt.
  if (result.replayed) await removeStoredImage(uploaded.storageKey);
  return confirmedMedia(context, result.mediaId, kind, alt);
}

export function mediaKind(value: string): SellerMediaKind | null {
  return value === "product" || value === "store_logo" || value === "avatar" ? value : null;
}

export function mediaForm(value: unknown): FormData {
  if (!value || typeof value !== "object" || typeof (value as FormData).get !== "function") {
    throw new BackendError("invalid_request", "Send multipart form data.");
  }
  return value as FormData;
}
