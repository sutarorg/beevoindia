import { emptyOnboardingDraft } from "@/lib/auth/draft";
import type { OnboardingDraft } from "@/lib/auth/contracts";
import { isValidStoreSlug } from "@/lib/auth/validation";
import { BackendError } from "./errors";
import { createUserClient, requireVerifiedSeller } from "./supabase";
import { onboardingDraft, record, uuid } from "./validation";

const RESERVED_SLUGS = new Set(["clothing-preview", "jewellery-preview", "home-preview", "beauty-preview"]);

function version(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function presentDraft(row: { payload: unknown; version: number; updated_at: string }): OnboardingDraft {
  const draft = onboardingDraft(row.payload);
  return { ...draft, serverVersion: row.version, updatedAt: row.updated_at };
}

export async function getOnboardingDraft() {
  const client = await createUserClient();
  const { seller } = await requireVerifiedSeller(client);
  const { data, error } = await client.from("onboarding_drafts").select("payload, version, updated_at").eq("seller_id", seller.id).maybeSingle();
  if (error) throw new BackendError("service_unavailable", "The saved setup draft could not be loaded.", { cause: error });
  if (!data) return { draft: emptyOnboardingDraft(), version: 0 };
  return { draft: presentDraft(data), version: data.version };
}

export async function saveOnboardingDraft(input: unknown) {
  const body = record(input);
  const client = await createUserClient();
  const { seller } = await requireVerifiedSeller(client);
  const draft = onboardingDraft(body.draft);
  const requestedVersion = version(Object.prototype.hasOwnProperty.call(body, "version") ? body.version : draft.serverVersion);
  const { data: existing, error: readError } = await client.from("onboarding_drafts").select("version").eq("seller_id", seller.id).maybeSingle();
  if (readError) throw new BackendError("service_unavailable", "The saved setup draft could not be checked.", { cause: readError });
  if (existing && requestedVersion === null) throw new BackendError("conflict", "Reload the newer server draft before saving; no changes were overwritten.");
  if (!existing && requestedVersion !== null && requestedVersion !== 0) throw new BackendError("conflict", "The server draft version does not match.");
  const { data, error } = await client.rpc("beevo_save_onboarding_draft", {
    p_seller_id: seller.id,
    p_payload: draft,
    p_version: requestedVersion,
  });
  if (error) throw new BackendError("service_unavailable", "The setup draft could not be saved.", { cause: error });
  const result = data as { ok?: boolean; error?: string; message?: string } | null;
  if (!result?.ok) throw new BackendError(result?.error === "conflict" ? "conflict" : "invalid_request", result?.message || "The setup draft could not be saved.");
  return getOnboardingDraft();
}

export async function checkStoreSlug(slugValue: unknown) {
  if (typeof slugValue !== "string" || !isValidStoreSlug(slugValue) || RESERVED_SLUGS.has(slugValue)) {
    return { slug: typeof slugValue === "string" ? slugValue : "", available: false };
  }
  const client = await createUserClient();
  // Slug checks require a verified, active seller but do not require an accepted store.
  await requireVerifiedSeller(client);
  const { data, error } = await client.rpc("beevo_check_store_slug", { p_slug: slugValue });
  if (error) throw new BackendError("service_unavailable", "The store address could not be checked.", { cause: error });
  const result = data as { ok?: boolean; available?: boolean } | null;
  if (!result?.ok || typeof result.available !== "boolean") throw new BackendError("service_unavailable", "The store address could not be checked.");
  return { slug: slugValue, available: result.available };
}

export async function submitOnboarding(input: unknown) {
  const body = record(input);
  const client = await createUserClient();
  const { seller } = await requireVerifiedSeller(client);
  const draft = onboardingDraft(body.draft, true);
  const requestedVersion = version(Object.prototype.hasOwnProperty.call(body, "version") ? body.version : draft.serverVersion);
  const { data: existing, error: readError } = await client.from("onboarding_drafts").select("version").eq("seller_id", seller.id).maybeSingle();
  if (readError) throw new BackendError("service_unavailable", "The setup draft could not be checked.", { cause: readError });
  if (existing && requestedVersion !== existing.version) throw new BackendError("conflict", "A newer server draft exists. Review it before submitting.");
  const { data, error } = await client.rpc("beevo_submit_onboarding", {
    p_seller_id: seller.id,
    p_payload: draft,
    p_version: requestedVersion,
  });
  if (error) throw new BackendError("service_unavailable", "The store setup could not be accepted.", { cause: error });
  const result = data as { ok?: boolean; error?: string; message?: string; storeId?: string; slug?: string; version?: number } | null;
  if (!result?.ok) {
    const code = result?.error === "slug_taken" ? "slug_taken" : result?.error === "conflict" ? "conflict" : "invalid_request";
    throw new BackendError(code, result?.message || "The store setup could not be accepted.");
  }
  if (typeof result.version !== "number" || !Number.isInteger(result.version) || result.version <= 0 || typeof result.storeId !== "string" || typeof result.slug !== "string" || !isValidStoreSlug(result.slug) || RESERVED_SLUGS.has(result.slug)) {
    throw new BackendError("service_unavailable", "The store setup returned an incomplete acceptance response.");
  }
  const storeId = uuid(result.storeId, "Store id");
  return { accepted: true as const, storeId, slug: result.slug, draft: { ...draft, serverVersion: result.version } };
}
