import assert from "node:assert/strict";
import test from "node:test";
import { emptyOnboardingDraft, isOnboardingDraft, parseOnboardingDraft } from "../lib/auth/draft";
import { isSafeInternalNext, safeInternalNext } from "../lib/auth/safe-next";
import {
  isValidIndianNumber,
  isValidStoreSlug,
  slugify,
  validateINRPrice,
  validateResetPassword,
  validateSignup,
} from "../lib/auth/validation";
import { openRazorpayCheckout } from "../lib/integrations/razorpay";

test("safe internal next preserves only same-origin path destinations", () => {
  assert.equal(safeInternalNext("/onboarding/payment?step=plan#details", "/login", "https://beevo.in"), "/onboarding/payment?step=plan#details");
  assert.equal(safeInternalNext("https://beevo.in/dashboard?tab=store", "/login", "https://beevo.in"), "/dashboard?tab=store");
  for (const value of [
    "https://evil.example/phish",
    "//evil.example/phish",
    "javascript:alert(1)",
    "/\\evil.example",
    "/%2f%2fevil.example",
    "/%5cevil.example",
  ]) {
    assert.equal(safeInternalNext(value, "/login", "https://beevo.in"), "/login", value);
  }
  assert.equal(safeInternalNext("https://evil.example/phish", "/login", "http://localhost:3000"), "/login");
  assert.equal(safeInternalNext("https://evil.example/phish", "/%2f%2fevil.example", "https://beevo.in"), "/onboarding");
  assert.equal(safeInternalNext("https://evil.example/phish", "/\\evil.example", "https://beevo.in"), "/onboarding");
  assert.equal(isSafeInternalNext("", "https://beevo.in"), false);
  assert.equal(isSafeInternalNext("https://evil.example/phish", "https://beevo.in"), false);
  assert.equal(isSafeInternalNext("/onboarding", "https://beevo.in"), true);
});

test("signup and recovery validation require useful, non-redundant fields", () => {
  assert.deepEqual(validateSignup({ email: "bad", password: "short", consent: false }), {
    email: "Enter a valid email address.",
    password: "Use 8–72 characters.",
    consent: "Please acknowledge the Terms and Privacy Policy.",
  });
  assert.deepEqual(validateSignup({ email: "seller@example.com", password: "seller123", consent: true }), {});
  assert.deepEqual(validateResetPassword("seller123", "seller124"), { confirmPassword: "Passwords do not match." });
  assert.deepEqual(validateResetPassword("seller123", "seller123"), {});
});

test("physical store slugs and Indian phone validation are deterministic", () => {
  assert.equal(slugify("  My Store & Co.  "), "my-store-co");
  assert.equal(isValidStoreSlug("my-store-2"), true);
  assert.equal(isValidStoreSlug("My Store"), false);
  assert.equal(isValidStoreSlug("ab"), false);
  assert.equal(isValidIndianNumber("98765 43210"), true);
  assert.equal(isValidIndianNumber("+91 98765 43210"), true);
  assert.equal(isValidIndianNumber("12345 67890"), false);
  assert.equal(validateINRPrice("899"), null);
  assert.equal(validateINRPrice("899.50"), null);
  assert.match(validateINRPrice("899.999") ?? "", /two decimals/);
  assert.match(validateINRPrice("0") ?? "", /greater than/);
});

test("draft parsing recovers valid saved steps without inventing records", () => {
  const draft = emptyOnboardingDraft();
  draft.currentStep = 3;
  draft.furthestStep = 4;
  draft.business.name = "Test Physical Goods";
  draft.plan = "quarter";
  const parsed = parseOnboardingDraft(JSON.stringify(draft));
  assert.equal(parsed?.currentStep, 3);
  assert.equal(parsed?.furthestStep, 4);
  assert.equal(parsed?.business.name, "Test Physical Goods");
  assert.equal(parsed?.plan, "quarter");
  assert.equal(parsed?.contact.whatsappCountryCode, "+91");
  assert.equal(parseOnboardingDraft("not json"), null);
  assert.equal(parseOnboardingDraft(JSON.stringify({ currentStep: 99 }))?.currentStep, 1);
  assert.equal(parseOnboardingDraft(JSON.stringify({ business: "invalid" }))?.business.name, "");
  assert.equal(isOnboardingDraft(draft), true);
  assert.equal(isOnboardingDraft({ ...draft, business: null }), false);
  assert.equal(isOnboardingDraft({ ...draft, store: { ...draft.store, logo: { name: "bad" } } }), false);
});

test("Razorpay adapter never opens or confirms a payment without Checkout", async () => {
  const result = await openRazorpayCheckout(
    { key: "test", amount: 79900, currency: "INR", order_id: "order_test", name: "BEEVO", description: "3 months" },
    { onSuccess: () => undefined, onDismiss: () => undefined, onFailure: () => undefined },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "service_unavailable");
});
