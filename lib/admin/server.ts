import { randomUUID } from "node:crypto";
import type { AdminAccessResult } from "./contracts";

/**
 * Prompt 6 server boundary. Replace this deny-by-default resolver with a
 * per-request Supabase SSR client, verified claims, and an exact-UUID
 * admin_users lookup. Never use a browser isAdmin flag or a service-role key.
 */
export async function getAdminAccess(): Promise<AdminAccessResult> {
  return {
    status: "configuration_error",
    code: "not_configured",
    correlationId: randomUUID(),
  };
}
