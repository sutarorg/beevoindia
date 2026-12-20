import type { SellerMedia } from "./contracts";

/** Saved media must be an HTTPS URL or a same-origin root-relative path, never a local object/data URL. */
export function isSavedMediaUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\")) return true;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function isSellerMedia(value: unknown): value is SellerMedia {
  if (!value || typeof value !== "object") return false;
  const media = value as Partial<SellerMedia>;
  return typeof media.id === "string" && media.id.length > 0 &&
    typeof media.name === "string" && typeof media.url === "string" &&
    typeof media.alt === "string" && typeof media.position === "number" && Number.isFinite(media.position) &&
    (media.uploadStatus === "pending" || media.uploadStatus === "uploaded" || media.uploadStatus === "failed");
}

export function isConfirmedMedia(value: unknown): value is SellerMedia {
  return isSellerMedia(value) && value.uploadStatus === "uploaded" && isSavedMediaUrl(value.url);
}
