import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import sharp, { type Metadata } from "sharp";
import { hasR2Config } from "./config";
import { BackendError } from "./errors";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "avif"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export type UploadedImage = {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  extension: string;
};

function client() {
  if (!hasR2Config()) throw new BackendError("not_configured", "Private media storage is not connected yet.");
  const accountId = process.env.R2_ACCOUNT_ID!;
  const endpoint = process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`;
  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

function bucket() {
  return process.env.R2_BUCKET!;
}

export async function validateAndUploadImage(sellerId: string, kind: string, file: File): Promise<UploadedImage> {
  if (!file || typeof file.arrayBuffer !== "function") throw new BackendError("invalid_request", "Choose an image file.");
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) throw new BackendError("invalid_request", "Images must be smaller than 5 MB.");
  const buffer = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new BackendError("invalid_request", "The file is not a readable image.");
  }
  const format = metadata.format;
  if (!format || !ALLOWED_FORMATS.has(format) || !metadata.width || !metadata.height || metadata.width > 12_000 || metadata.height > 12_000) {
    throw new BackendError("invalid_request", "Use a JPEG, PNG, WebP, or AVIF image within the dimension limit.");
  }
  const extension = format === "jpeg" ? "jpg" : format;
  const storageKey = `sellers/${sellerId}/${kind}/${randomUUID()}.${extension}`;
  const mimeType = `image/${format === "jpeg" ? "jpeg" : format}`;
  try {
    await client().send(new PutObjectCommand({
      Bucket: bucket(),
      Key: storageKey,
      Body: buffer,
      ContentType: mimeType,
      CacheControl: "private, no-store",
      Metadata: { seller: sellerId, kind },
    }));
  } catch (error) {
    throw new BackendError("service_unavailable", "The private media upload could not be completed. Your entries are preserved.", { cause: error });
  }
  return { storageKey, mimeType, sizeBytes: buffer.byteLength, width: metadata.width, height: metadata.height, extension };
}

export async function removeStoredImage(storageKey: string) {
  if (!/^sellers\/[0-9a-f-]+\/[a-z-]+\/[0-9a-f-]+\.(jpg|png|webp|avif)$/i.test(storageKey)) return;
  try {
    await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: storageKey }));
  } catch {
    // A later reconciliation job can remove an orphaned object. Do not expose
    // provider diagnostics to the browser.
  }
}

export type PrivateImageDownload = {
  body: Uint8Array;
  contentType: string;
};

/** Download bytes inside the server boundary. The caller must authorize the
 * media first; signed provider URLs and storage keys never reach the browser. */
export async function downloadPrivateImage(storageKey: string, mimeType: string): Promise<PrivateImageDownload> {
  if (!/^sellers\/[0-9a-f-]+\/[a-z-]+\/[0-9a-f-]+\.(jpg|png|webp|avif)$/i.test(storageKey) || !ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new BackendError("not_found", "Media not found.");
  }
  try {
    const result = await client().send(new GetObjectCommand({
      Bucket: bucket(),
      Key: storageKey,
      ResponseContentType: mimeType,
      ResponseContentDisposition: "inline",
    }));
    if (!result.Body) throw new Error("Empty private object");
    const contentType = result.ContentType || mimeType;
    const length = result.ContentLength ?? 0;
    if (!ALLOWED_MIME_TYPES.has(contentType) || contentType !== mimeType || length < 0 || length > MAX_IMAGE_BYTES) throw new Error("Unsafe private object metadata");
    const body = await result.Body.transformToByteArray();
    if (body.byteLength === 0 || body.byteLength > MAX_IMAGE_BYTES || (result.ContentLength !== undefined && body.byteLength !== result.ContentLength)) throw new Error("Unsafe private object size");
    return { body, contentType };
  } catch (error) {
    if (error instanceof BackendError) throw error;
    throw new BackendError("service_unavailable", "Private media could not be loaded.", { cause: error });
  }
}
