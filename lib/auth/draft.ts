import type { OnboardingDraft, OnboardingStep } from "./contracts";

export const ONBOARDING_DRAFT_KEY = "beevo.onboarding.draft.v1";
export const VERIFICATION_EMAIL_KEY = "beevo.verification.email.v1";

type DraftRecord = Record<string, unknown>;

function asRecord(value: unknown): DraftRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as DraftRecord
    : null;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function step(value: unknown): OnboardingStep {
  return value === 2 || value === 3 || value === 4 || value === 5 ? value : 1;
}

function isStep(value: unknown): value is OnboardingStep {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function parseLogo(value: unknown) {
  const logo = asRecord(value);
  if (!logo) return null;
  const name = text(logo.name);
  const type = text(logo.type);
  const dataUrl = text(logo.dataUrl);
  return name && type && dataUrl ? { name, type, dataUrl } : null;
}

/** Runtime guard for server payloads; local parsing below remains tolerant of older drafts. */
export function isOnboardingDraft(value: unknown): value is OnboardingDraft {
  const root = asRecord(value);
  if (!root) return false;
  const business = asRecord(root.business);
  const store = asRecord(root.store);
  const contact = asRecord(root.contact);
  const product = asRecord(root.product);
  const logo = store ? asRecord(store.logo) : null;
  const validLogo = !store || store.logo === null || Boolean(
    logo && typeof logo.name === "string" && typeof logo.type === "string" && typeof logo.dataUrl === "string",
  );
  return Boolean(
    isStep(root.currentStep) && isStep(root.furthestStep) &&
    business && typeof business.name === "string" && typeof business.category === "string" && typeof business.contactName === "string" &&
    store && typeof store.displayName === "string" && typeof store.slug === "string" && typeof store.description === "string" && validLogo &&
    contact && contact.whatsappCountryCode === "+91" && typeof contact.whatsappNumber === "string" &&
    typeof contact.businessEmail === "string" && typeof contact.businessPhone === "string" &&
    product && typeof product.name === "string" && typeof product.description === "string" && typeof product.price === "string" &&
    (root.plan === null || root.plan === "month" || root.plan === "quarter" || root.plan === "year") &&
    (root.paymentOrderId === null || typeof root.paymentOrderId === "string") &&
    (root.updatedAt === null || typeof root.updatedAt === "string"),
  );
}

export function emptyOnboardingDraft(): OnboardingDraft {
  return {
    currentStep: 1,
    furthestStep: 1,
    business: { name: "", category: "", contactName: "" },
    store: { displayName: "", slug: "", description: "", logo: null },
    contact: { whatsappCountryCode: "+91", whatsappNumber: "", businessEmail: "", businessPhone: "" },
    product: { name: "", description: "", price: "" },
    plan: null,
    paymentOrderId: null,
    updatedAt: null,
  };
}

export function parseOnboardingDraft(value: string | null): OnboardingDraft | null {
  if (!value) return null;
  try {
    const root = asRecord(JSON.parse(value) as unknown);
    if (!root) return null;
    const empty = emptyOnboardingDraft();
    const business = asRecord(root.business) ?? {};
    const store = asRecord(root.store) ?? {};
    const contact = asRecord(root.contact) ?? {};
    const product = asRecord(root.product) ?? {};
    return {
      ...empty,
      currentStep: step(root.currentStep),
      furthestStep: step(root.furthestStep),
      business: {
        name: text(business.name),
        category: text(business.category),
        contactName: text(business.contactName),
      },
      store: {
        displayName: text(store.displayName),
        slug: text(store.slug),
        description: text(store.description),
        logo: parseLogo(store.logo),
      },
      contact: {
        whatsappCountryCode: "+91",
        whatsappNumber: text(contact.whatsappNumber),
        businessEmail: text(contact.businessEmail),
        businessPhone: text(contact.businessPhone),
      },
      product: {
        name: text(product.name),
        description: text(product.description),
        price: text(product.price),
      },
      plan: root.plan === "month" || root.plan === "quarter" || root.plan === "year" ? root.plan : null,
      paymentOrderId: typeof root.paymentOrderId === "string" ? root.paymentOrderId : null,
      updatedAt: typeof root.updatedAt === "string" ? root.updatedAt : null,
      ...(typeof root.serverVersion === "number" && Number.isInteger(root.serverVersion) && root.serverVersion > 0 ? { serverVersion: root.serverVersion } : {}),
    };
  } catch {
    return null;
  }
}

export function readOnboardingDraft() {
  if (typeof window === "undefined") return null;
  try {
    return parseOnboardingDraft(window.localStorage.getItem(ONBOARDING_DRAFT_KEY));
  } catch {
    return null;
  }
}

export function persistOnboardingDraft(draft: OnboardingDraft) {
  if (typeof window === "undefined") return false;
  try {
    const withTimestamp = { ...draft, updatedAt: new Date().toISOString() };
    window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(withTimestamp));
    return true;
  } catch {
    return false;
  }
}

export function clearOnboardingDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // The visible draft remains recoverable if browser storage is unavailable.
  }
}

export function readVerificationEmail() {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(VERIFICATION_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeVerificationEmail(email: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(VERIFICATION_EMAIL_KEY, email);
  } catch {
    // The email can be entered manually on the verification page.
  }
}

export function clearVerificationEmail() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(VERIFICATION_EMAIL_KEY);
  } catch {
    // No action is needed when browser storage is unavailable.
  }
}
