import type { OnboardingDraft, OnboardingStep } from "./contracts";

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const STORE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

export function passwordCriteria(password: string) {
  return {
    length: password.length >= 8 && password.length <= 72,
    letter: /[A-Za-z]/.test(password),
    number: /\d/.test(password),
  };
}

export function passwordError(password: string) {
  const criteria = passwordCriteria(password);
  if (!criteria.length) return "Use 8–72 characters.";
  if (!criteria.letter || !criteria.number) return "Include at least one letter and one number.";
  return null;
}

export function validateSignup(input: { email: string; password: string; consent: boolean }) {
  const errors: Record<string, string> = {};
  if (!isValidEmail(input.email)) errors.email = "Enter a valid email address.";
  const passwordIssue = passwordError(input.password);
  if (passwordIssue) errors.password = passwordIssue;
  if (!input.consent) errors.consent = "Please acknowledge the Terms and Privacy Policy.";
  return errors;
}

export function validateLogin(input: { email: string; password: string }) {
  const errors: Record<string, string> = {};
  if (!isValidEmail(input.email)) errors.email = "Enter a valid email address.";
  if (!input.password) errors.password = "Enter your password.";
  return errors;
}

export function validateEmailField(email: string) {
  return isValidEmail(email) ? null : "Enter a valid email address.";
}

export function validateResetPassword(password: string, confirmation: string) {
  const errors: Record<string, string> = {};
  const passwordIssue = passwordError(password);
  if (passwordIssue) errors.password = passwordIssue;
  if (!confirmation) errors.confirmPassword = "Confirm your new password.";
  else if (password !== confirmation) errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

export function isValidStoreSlug(value: string) {
  return value.length >= 3 && value.length <= 48 && STORE_SLUG_PATTERN.test(value);
}

export function normalizeIndianNumber(value: string) {
  const digits = value.replace(/[\s()+-]/g, "");
  if (digits.startsWith("91") && digits.length === 12) return digits.slice(2);
  return digits;
}

export function isValidIndianNumber(value: string) {
  return /^[6-9]\d{9}$/.test(normalizeIndianNumber(value));
}

export function isValidOptionalPhone(value: string) {
  if (!value.trim()) return true;
  return /^\+?[0-9\s()-]{7,20}$/.test(value.trim()) && value.replace(/\D/g, "").length >= 7;
}

export function validateINRPrice(value: string) {
  if (!value.trim()) return "Enter a price in INR.";
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return "Use a valid INR amount with up to two decimals.";
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "Price must be greater than ₹0.";
  if (amount > 1_000_000) return "Enter a price below ₹10,00,000.";
  return null;
}

export function validateBusiness(draft: OnboardingDraft) {
  const errors: Record<string, string> = {};
  if (!draft.business.name.trim()) errors.businessName = "Enter your business name.";
  if (!draft.business.category) errors.category = "Choose a physical-product category.";
  if (!draft.business.contactName.trim()) errors.contactName = "Enter the contact person's name.";
  return errors;
}

export function validateStore(draft: OnboardingDraft) {
  const errors: Record<string, string> = {};
  if (!draft.store.displayName.trim()) errors.storeName = "Enter a store display name.";
  if (!isValidStoreSlug(draft.store.slug)) {
    errors.slug = "Use 3–48 lowercase letters, numbers, or single hyphens.";
  }
  return errors;
}

export function validateContact(draft: OnboardingDraft) {
  const errors: Record<string, string> = {};
  if (!isValidIndianNumber(draft.contact.whatsappNumber)) {
    errors.whatsappNumber = "Enter a valid 10-digit Indian mobile number.";
  }
  if (draft.contact.businessEmail && !isValidEmail(draft.contact.businessEmail)) {
    errors.businessEmail = "Enter a valid business email or leave it blank.";
  }
  if (!isValidOptionalPhone(draft.contact.businessPhone)) {
    errors.businessPhone = "Enter a valid phone number or leave it blank.";
  }
  return errors;
}

export function productIsPartiallyFilled(draft: OnboardingDraft) {
  return Boolean(
    draft.product.name.trim() || draft.product.description.trim() || draft.product.price.trim(),
  );
}

export function validateProduct(draft: OnboardingDraft) {
  if (!productIsPartiallyFilled(draft)) return {};
  const errors: Record<string, string> = {};
  if (!draft.product.name.trim()) errors.productName = "Enter a product name or clear the starter product fields.";
  const priceIssue = validateINRPrice(draft.product.price);
  if (priceIssue) errors.productPrice = priceIssue;
  return errors;
}

export function validatePlan(draft: OnboardingDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.plan) errors.plan = "Choose one fixed subscription term.";
  return errors;
}

export function validateOnboardingStep(step: OnboardingStep, draft: OnboardingDraft): Record<string, string> {
  if (step === 1) return validateBusiness(draft);
  if (step === 2) return validateStore(draft);
  if (step === 3) return validateContact(draft);
  if (step === 4) return validateProduct(draft);
  return validatePlan(draft);
}

export function validateAllOnboarding(draft: OnboardingDraft) {
  return {
    ...validateBusiness(draft),
    ...validateStore(draft),
    ...validateContact(draft),
    ...validateProduct(draft),
    ...validatePlan(draft),
  };
}

export function firstInvalidStep(draft: OnboardingDraft): OnboardingStep {
  for (const step of [1, 2, 3, 4, 5] as const) {
    if (Object.keys(validateOnboardingStep(step, draft)).length > 0) return step;
  }
  return 5;
}
