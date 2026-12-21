import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { BackendError } from "./errors";

export const STORE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

function tokenPepper() {
  const pepper = process.env.STORE_TOKEN_PEPPER?.trim();
  if (!pepper || pepper.length < 32) {
    throw new BackendError("not_configured", "Private customer order links are not configured.");
  }
  return pepper;
}

/** Deterministic per store/idempotency scope, so an unchanged retry can recover
 * the same bearer token without the database retaining that raw token. */
export function checkoutAccessToken(storeId: string, idempotencyKey: string) {
  return createHmac("sha256", tokenPepper())
    .update(`customer-order-access\0${storeId}\0${idempotencyKey}`)
    .digest("base64url");
}

export function hashAccessToken(token: string) {
  return createHmac("sha256", tokenPepper()).update(token).digest("hex");
}

export function safeTokenHashEqual(left: string, right: string) {
  if (!/^[a-f0-9]{64}$/i.test(left) || !/^[a-f0-9]{64}$/i.test(right)) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validAccessToken(token: unknown): token is string {
  return typeof token === "string" && STORE_TOKEN_PATTERN.test(token);
}

export function validIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && IDEMPOTENCY_KEY_PATTERN.test(value);
}

/** Stable JSON is used only for comparing an idempotent request, never as a secret. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(",")}}`;
}

export function payloadHash(value: unknown) {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}

export function newOrderReference() {
  return `BEV-${randomBytes(6).toString("hex").toUpperCase()}`;
}
