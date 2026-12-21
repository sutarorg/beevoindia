import { randomUUID } from "node:crypto";
import type { AdminAccessResult, AdminIdentity, AdminSession } from "./contracts";
import { isAdminAuthUserId, isRecord } from "./validation";
import { isValidEmail } from "@/lib/auth/validation";
import { backendEnvironment } from "@/lib/backend/config";
import { BackendError } from "@/lib/backend/errors";
import { createUserClient, getVerifiedUser, type DbClient } from "@/lib/backend/supabase";

function failure(status: Exclude<AdminAccessResult extends { status: infer S } ? S : never, "allowed">, code?: string): AdminAccessResult {
  return { status, ...(code ? { code: code as never } : {}), correlationId: randomUUID() } as AdminAccessResult;
}

/** Resolve admin access from the current request's verified Auth identity and
 * the exact registry row. This deliberately never uses a service-role client. */
export async function getAdminAccess(existingClient?: DbClient): Promise<AdminAccessResult> {
  let client: DbClient;
  try {
    client = existingClient ?? await createUserClient();
  } catch (error) {
    if (error instanceof BackendError && error.code === "not_configured") return failure("configuration_error", "not_configured");
    return failure("service_unavailable", "service_unavailable");
  }

  let user;
  try {
    user = await getVerifiedUser(client, true);
  } catch (error) {
    if (error instanceof BackendError && error.code === "unauthorized") return failure("unauthenticated", "unauthorized");
    if (error instanceof BackendError && error.code === "unverified") return failure("unverified", "unverified");
    return failure("service_unavailable", "service_unavailable");
  }
  if (!isAdminAuthUserId(user.id)) return failure("unauthenticated", "unauthorized");

  const { data: registry, error } = await client.from("admin_users").select("auth_user_id, email, display_name, role, enabled").eq("auth_user_id", user.id).maybeSingle();
  if (error) return failure("registry_unavailable", "registry_unavailable");
  if (!registry) return failure("not_registered", "not_registered");
  if (!isRecord(registry) || registry.enabled !== true || registry.role !== "super_admin") return failure("disabled", "disabled");
  const email = typeof registry.email === "string" ? registry.email : user.email ?? "";
  const authEmail = typeof user.email === "string" ? user.email : "";
  const displayName = typeof registry.display_name === "string" && registry.display_name ? registry.display_name : null;
  if (!isValidEmail(email) || !authEmail || email.toLowerCase() !== authEmail.toLowerCase()) return failure("disabled", "disabled");
  const admin: AdminIdentity = { authUserId: user.id, email, displayName, role: "super_admin", enabled: true };
  const session: AdminSession = {
    admin,
    environment: backendEnvironment(),
    environmentSource: "server",
    sessionFreshness: new Date().toISOString(),
  };
  return { status: "allowed", data: session };
}
