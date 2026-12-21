import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import { safeInternalNext } from "@/lib/auth/safe-next";
import { passwordError, validateLogin, validateSignup } from "@/lib/auth/validation";
import { BackendError } from "./errors";
import { checkRateLimit, requestIdentifier } from "./rate-limit";
import { createUserClient, getVerifiedUser, type DbClient } from "./supabase";

const RECOVERY_COOKIE = "beevo_recovery_v1";
const RECOVERY_MAX_AGE_SECONDS = 10 * 60;
const TERMS_VERSION = "2026-12-20";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function recoverySecret() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.STORE_TOKEN_PEPPER?.trim() || null;
}

function siteOrigin(request: NextRequest) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const production = process.env.APP_ENV === "production";
  if (configured) {
    try {
      const url = new URL(configured);
      if (production && url.protocol !== "https:") throw new Error("insecure origin");
      return url.origin;
    } catch {
      throw new BackendError("not_configured", "The site auth redirect is not configured correctly.");
    }
  }
  if (production) throw new BackendError("not_configured", "The production site URL is not configured.");
  return request.nextUrl.origin;
}

export function authCallbackUrl(request: NextRequest, flow: "verify" | "recovery", next: string) {
  const origin = siteOrigin(request);
  const url = new URL("/auth/callback", origin);
  if (new URL(origin).protocol !== "https:" && process.env.APP_ENV === "production") {
    throw new BackendError("not_configured", "The production auth redirect must use HTTPS.");
  }
  url.searchParams.set("type", flow === "recovery" ? "recovery" : "signup");
  url.searchParams.set("next", safeInternalNext(next, flow === "recovery" ? "/login" : "/onboarding", origin));
  return url.toString();
}

function signatureEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function makeRecoveryGrant(userId: string, expiresAt: number) {
  const secret = recoverySecret();
  if (!secret || !UUID_PATTERN.test(userId)) return null;
  const payload = `${expiresAt}.${userId}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

type RecoveryGrantState = "valid" | "invalid" | "expired" | "missing" | "unavailable";

async function readRecoveryGrant(): Promise<{ state: RecoveryGrantState; userId?: string }> {
  const secret = recoverySecret();
  if (!secret) return { state: "unavailable" };
  const store = await cookies();
  const raw = store.get(RECOVERY_COOKIE)?.value;
  if (!raw) return { state: "missing" };
  const parts = raw.split(".");
  if (parts.length !== 3) return { state: "invalid" };
  const [expiresText, userId, signature] = parts;
  const expiresAt = Number(expiresText);
  if (!Number.isSafeInteger(expiresAt) || !UUID_PATTERN.test(userId) || !signature) return { state: "invalid" };
  const expected = makeRecoveryGrant(userId, expiresAt);
  if (!expected) return { state: "unavailable" };
  const expectedSignature = expected.split(".")[2];
  if (!signatureEqual(signature, expectedSignature)) return { state: "invalid" };
  if (expiresAt <= Math.floor(Date.now() / 1000)) return { state: "expired" };
  return { state: "valid", userId };
}

function redirectResponse(destination: URL, recoveryUserId?: string, secure = false) {
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  if (recoveryUserId) {
    const grant = makeRecoveryGrant(recoveryUserId, Math.floor(Date.now() / 1000) + RECOVERY_MAX_AGE_SECONDS);
    if (grant) {
      response.cookies.set(RECOVERY_COOKIE, grant, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: RECOVERY_MAX_AGE_SECONDS,
      });
    }
  }
  return response;
}

export function clearRecoveryCookie(response: NextResponse) {
  response.cookies.set(RECOVERY_COOKIE, "", {
    httpOnly: true,
    secure: process.env.APP_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

async function accountDestination(client: DbClient, user: User) {
  const { data: seller, error: sellerError } = await client.from("sellers").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (sellerError) throw new BackendError("account_lookup_failed", "The account destination could not be determined.");
  if (!seller) return "/onboarding";
  const { data: store, error: storeError } = await client.from("stores").select("id").eq("seller_id", seller.id).maybeSingle();
  if (storeError) throw new BackendError("service_unavailable", "The account destination could not be determined.");
  if (!store) return "/onboarding";
  const { data: subscription, error: subscriptionError } = await client.from("seller_subscriptions").select("status, ends_at").eq("seller_id", seller.id).maybeSingle();
  if (subscriptionError) throw new BackendError("service_unavailable", "The subscription destination could not be determined.");
  const active = subscription && ["active", "manual_grant"].includes(subscription.status) && subscription.ends_at && Date.parse(subscription.ends_at) > Date.now();
  return active ? "/dashboard" : "/dashboard/subscription/renew";
}

export async function signup(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) throw new BackendError("invalid_request", "Send a valid signup request.");
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const errors = validateSignup({ email, password, consent: body.consent === true });
  if (Object.keys(errors).length) throw new BackendError("invalid_request", Object.values(errors)[0]);
  const client = await createUserClient();
  await checkRateLimit("signup", requestIdentifier(request), 5, 3600);
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: authCallbackUrl(request, "verify", "/onboarding"),
      // The server, not the browser, records the terms acknowledgement in the
      // Auth metadata consumed by the seller provisioning trigger.
      data: { terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION },
    },
  });
  if (error) {
    if (/already|exists/i.test(error.message)) throw new BackendError("email_exists", "An account with this email already exists. Log in or recover your password.");
    throw new BackendError("service_unavailable", "The account could not be created. No onboarding access was granted.", { cause: error });
  }
  // Supabase may return an obfuscated user for an existing email. Never treat
  // that response as proof that a new account was created.
  if (!data.user || (Array.isArray(data.user.identities) && data.user.identities.length === 0)) {
    throw new BackendError("email_exists", "An account with this email already exists. Log in or recover your password.");
  }
  if (data.user.email_confirmed_at) return { verificationRequired: false as const, destination: "/login" as const };
  return { verificationRequired: true as const };
}

export async function login(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) throw new BackendError("invalid_request", "Send a valid login request.");
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (Object.keys(validateLogin({ email, password })).length) throw new BackendError("invalid_request", "Check your email and password.");
  const client = await createUserClient();
  await checkRateLimit("login", requestIdentifier(request), 10, 300);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new BackendError("invalid_credentials", "We couldn't log you in. Check your email and password and try again.");
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) throw new BackendError("invalid_credentials", "We couldn't verify your login. Try again.");
  const user = userData.user;
  if (!user.email_confirmed_at) return { destination: "/verify-email?next=%2Fonboarding" };
  return { destination: await accountDestination(client, user) };
}

export async function forgotPassword(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BackendError("invalid_request", "Enter a valid email address.");
  const client = await createUserClient();
  await checkRateLimit("recovery", requestIdentifier(request), 3, 3600);
  // The response is deliberately identical for known and unknown accounts.
  await client.auth.resetPasswordForEmail(email, { redirectTo: authCallbackUrl(request, "recovery", "/login") }).catch(() => null);
  return { accepted: true as const };
}

export async function resetPassword(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const issue = passwordError(password);
  if (issue) throw new BackendError("invalid_request", issue);
  const client = await createUserClient();
  const user = await getVerifiedUser(client, false);
  const grant = await readRecoveryGrant();
  if (grant.state === "expired") throw new BackendError("expired_link", "This recovery link has expired. Request a new one.");
  if (grant.state !== "valid" || grant.userId !== user.id) {
    throw new BackendError("invalid_link", "This recovery link is invalid or has expired. Request a new one.");
  }
  const { error } = await client.auth.updateUser({ password });
  if (error) throw new BackendError("invalid_link", "This recovery link is invalid or has expired. Request a new one.");
  return { updated: true as const };
}

export async function resendVerification(request: NextRequest) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BackendError("invalid_request", "Enter a valid email address.");
  const client = await createUserClient();
  await checkRateLimit("resend", requestIdentifier(request), 3, 3600);
  await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: authCallbackUrl(request, "verify", "/onboarding") } }).catch(() => null);
  return { accepted: true as const };
}

export async function verificationStatus() {
  const client = await createUserClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { status: "missing" as const };
  if (!data.user.email_confirmed_at) return { status: "pending" as const };
  return { status: "already_verified" as const, destination: await accountDestination(client, data.user) };
}

export async function recoveryStatus() {
  const client = await createUserClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { status: "missing" as const };
  const grant = await readRecoveryGrant();
  if (grant.state === "unavailable") return { status: "unavailable" as const };
  if (grant.state === "valid" && grant.userId === data.user.id) return { status: "valid" as const };
  if (grant.state === "expired") return { status: "expired" as const };
  if (grant.state === "missing") return { status: "missing" as const };
  return { status: "invalid" as const };
}

export async function exchangeAuthCallback(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const isRecovery = params.get("type") === "recovery";
  const hasCredential = Boolean(params.get("code") || params.get("token_hash"));
  const origin = siteOrigin(request);
  const next = safeInternalNext(params.get("next"), isRecovery ? "/login" : "/onboarding", origin);
  const destination = new URL(isRecovery ? "/reset-password" : "/verify-email", origin);
  destination.searchParams.set("next", next);
  if (params.get("error") || !hasCredential) {
    destination.searchParams.set("state", params.get("error") ? "invalid" : "missing");
    return redirectResponse(destination);
  }
  const client = await createUserClient();
  let state = "invalid";
  let userId: string | undefined;
  if (params.get("code")) {
    const { data, error } = await client.auth.exchangeCodeForSession(params.get("code")!);
    if (!error && data.user) {
      state = "valid";
      userId = data.user.id;
    }
  } else {
    const tokenHash = params.get("token_hash")!;
    const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: isRecovery ? "recovery" : "email" });
    if (!error && data.user) {
      state = "valid";
      userId = data.user.id;
    }
  }
  if (isRecovery && state === "valid" && !recoverySecret()) state = "unavailable";
  destination.searchParams.set("state", state);
  return redirectResponse(destination, isRecovery && state === "valid" ? userId : undefined, new URL(origin).protocol === "https:");
}
