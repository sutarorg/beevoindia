import { timingSafeEqual } from "node:crypto";

/** Vercel Schedules path targets send CRON_SECRET as a bearer token. */
export function hasValidCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || secret.trim() !== secret) return false;
  const actual = request.headers.get("authorization");
  if (!actual) return false;
  const expectedBytes = Buffer.from(`Bearer ${secret}`);
  const actualBytes = Buffer.from(actual);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}
