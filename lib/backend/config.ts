/**
 * Server-only configuration detection. Values are never logged or returned.
 * Publishable Supabase keys may be public; service-role and provider secrets
 * must only be read from the deployment secret manager.
 */
function present(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function supabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!present(url) || !present(key)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  return { url: url.trim(), key: key.trim() };
}

export function hasSupabaseConfig() {
  return supabasePublicConfig() !== null;
}

export function hasSupabaseServiceRole() {
  return present(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function hasRazorpayConfig() {
  return present(process.env.RAZORPAY_KEY_ID) && present(process.env.RAZORPAY_KEY_SECRET);
}

export function hasRazorpayWebhookSecret() {
  return present(process.env.RAZORPAY_WEBHOOK_SECRET);
}

export function hasR2Config() {
  return Boolean(
    present(process.env.R2_ACCOUNT_ID) &&
    present(process.env.R2_ACCESS_KEY_ID) &&
    present(process.env.R2_SECRET_ACCESS_KEY) &&
    present(process.env.R2_BUCKET),
  );
}

export function hasResendConfig() {
  return present(process.env.RESEND_API_KEY) && present(process.env.RESEND_FROM_EMAIL);
}

export function backendEnvironment(): "production" | "staging" {
  return process.env.APP_ENV === "production" ? "production" : "staging";
}
