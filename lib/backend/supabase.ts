import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { hasSupabaseConfig, hasSupabaseServiceRole, supabasePublicConfig } from "./config";
import { BackendError } from "./errors";

export type DbClient = SupabaseClient;
export type UserClientCookie = { name: string; value: string; options: CookieOptions };
export type UserClientOptions = { onCookiesSet?: (cookies: UserClientCookie[]) => void };

/** A per-request cookie-aware client. Cookie writes are only attempted when the
 * enclosing Next.js context permits them (Route Handlers/Server Actions). The
 * optional observer lets a login route copy the same cookies to its response. */
export async function createUserClient(options: UserClientOptions = {}): Promise<DbClient> {
  const config = supabasePublicConfig();
  if (!config) throw new BackendError("not_configured", "The secure account service is not connected yet.");
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return store.getAll();
      },
      setAll(cookiesToSet) {
        options.onCookiesSet?.(cookiesToSet);
        try {
          cookiesToSet.forEach(({ name, value, options: cookieOptions }) => store.set(name, value, cookieOptions));
        } catch {
          // Server Components cannot write cookies. The Proxy refreshes optimistic
          // state; protected Route Handlers perform the actual session writes.
        }
      },
    },
  });
}

/** Service-role access is restricted to server-only reconciliation/bootstrap
 * paths. It must never be passed to a browser or public catalogue renderer. */
export function createAdminClient(): DbClient {
  const config = supabasePublicConfig();
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!config || !hasSupabaseServiceRole() || !secret) {
    throw new BackendError("not_configured", "The secure server data service is not connected yet.");
  }
  return createClient(config.url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export function assertSupabaseConfigured() {
  if (!hasSupabaseConfig()) throw new BackendError("not_configured", "The secure account service is not connected yet.");
}

export async function getVerifiedUser(client: DbClient, requireVerifiedEmail = true): Promise<User> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new BackendError("unauthorized", "Sign in to continue.");
  if (requireVerifiedEmail && !data.user.email_confirmed_at) {
    throw new BackendError("unverified", "Verify your email before continuing.");
  }
  return data.user;
}

export async function getSellerForUser(client: DbClient, userId: string) {
  const { data, error } = await client
    .from("sellers")
    .select("id, auth_user_id, email, name, lifecycle_status, created_at, updated_at")
    .eq("auth_user_id", userId)
    .maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The seller account could not be loaded.", { cause: error });
  if (!data) throw new BackendError("forbidden", "No seller account is associated with this identity.");
  if (data.lifecycle_status !== "active") throw new BackendError("forbidden", "This seller account is not active.");
  return data;
}

export async function requireVerifiedSeller(client: DbClient) {
  const user = await getVerifiedUser(client);
  const seller = await getSellerForUser(client, user.id);
  return { user, seller };
}

/**
 * Require the database-enforced subscription boundary as well as Auth. The RPC
 * repeats the Auth UUID check inside Supabase; a service-role client is never
 * used for this user-scoped decision.
 */
export async function requireActiveSeller(client?: DbClient) {
  const userClient = client ?? await createUserClient();
  const context = await requireVerifiedSeller(userClient);
  const { data, error } = await userClient.rpc("beevo_is_active_seller_entitled", {
    p_seller_id: context.seller.id,
  });
  if (error) throw new BackendError("service_unavailable", "Seller access could not be verified.", { cause: error });
  if (data !== true) throw new BackendError("forbidden", "An active BEEVO subscription is required for seller commerce.");
  return { ...context, client: userClient };
}
