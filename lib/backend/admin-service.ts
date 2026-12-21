import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import type { AdminAccessResult, AdminList, AdminSession } from "@/lib/admin/contracts";
import { getAdminAccess } from "@/lib/admin/server";
import { validateAdminLogin } from "@/lib/admin/validation";
import { isValidEmail } from "@/lib/auth/validation";
import { BackendError, type BackendErrorCode } from "./errors";
import { checkRateLimit, requestIdentifier } from "./rate-limit";
import { createUserClient, type DbClient, type UserClientCookie } from "./supabase";
import { pagination, paginationResult, record } from "./validation";

export type Row = Record<string, unknown>;
export type AdminContext = { client: DbClient; session: AdminSession };

export function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function number(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function boolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function nullableText(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function summary(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function freshPage<T>(items: T[], page: number, pageSize: number, total: number): AdminList<T> {
  return { ...paginationResult(items, page, pageSize, total), freshness: new Date().toISOString() };
}

export function safeSearch(value: string | null): string {
  if (!value) return "";
  if (value.length > 100) throw new BackendError("invalid_request", "Search text is too long.");
  return value.replace(/[%_,()\\"*]/g, " ").replace(/\s+/g, " ").trim();
}

function accessError(access: Exclude<AdminAccessResult, { status: "allowed" }>): BackendError {
  const code: BackendErrorCode = access.status === "unauthenticated" ? "unauthorized"
    : access.status === "unverified" ? "unverified"
      : access.status === "not_registered" ? "not_registered"
        : access.status === "disabled" ? "disabled"
          : access.status === "configuration_error" ? "not_configured"
            : access.status === "registry_unavailable" ? "registry_unavailable"
              : "service_unavailable";
  return new BackendError(code, "Administrator authorization could not be confirmed. No admin data or change was made.");
}

export async function requireAdminContext(existingClient?: DbClient): Promise<AdminContext> {
  const client = existingClient ?? await createUserClient();
  const access = await getAdminAccess(client);
  if (access.status !== "allowed") throw accessError(access);
  return { client, session: access.data };
}

export async function loginAdmin(request: NextRequest): Promise<{ destination: "/admin"; sessionCookies: UserClientCookie[] }> {
  const body = record(await request.json().catch(() => null));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!isValidEmail(email) || Object.keys(validateAdminLogin({ email, password, next: "/admin" })).length) {
    throw new BackendError("invalid_credentials", "We couldn't log you in. Check your email and password and try again.");
  }
  const sessionCookies: UserClientCookie[] = [];
  const client = await createUserClient({ onCookiesSet: (items) => sessionCookies.push(...items) });
  await checkRateLimit("admin-login", requestIdentifier(request), 10, 300);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new BackendError("invalid_credentials", "We couldn't log you in. Check your email and password and try again.");
  const access = await getAdminAccess(client);
  if (access.status !== "allowed") {
    // Login is deliberately non-enumerating: registry and verification failures
    // have the same public response as bad credentials.
    throw new BackendError("invalid_credentials", "We couldn't log you in. Check your email and password and try again.");
  }
  return { destination: "/admin" as const, sessionCookies };
}

export function newCorrelationId(): string {
  return randomUUID();
}

export function pageFrom(searchParams: URLSearchParams) {
  return pagination(searchParams);
}

export function bodyRecord(value: unknown): Row {
  return record(value);
}
