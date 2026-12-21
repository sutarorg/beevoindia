"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, MessageCircle, Store, Upload, X } from "lucide-react";
import { FormAlert, SelectField, SubmitButton, TextField } from "@/components/auth/form-controls";
import { focusFirstError } from "@/lib/auth/ui";
import {
  emptyOnboardingDraft,
  isOnboardingDraft,
  persistOnboardingDraft,
  readOnboardingDraft,
} from "@/lib/auth/draft";
import type { OnboardingDraft, OnboardingStep } from "@/lib/auth/contracts";
import {
  firstInvalidStep,
  isValidStoreSlug,
  slugify,
  validateAllOnboarding,
  validateOnboardingStep,
} from "@/lib/auth/validation";
import { checkStoreSlug, loadOnboardingDraft, saveOnboardingDraft, submitOnboardingDraft } from "@/lib/integrations/onboarding";
import { formatPrice, planFeatures, plans, type PlanId } from "@/lib/site";

const stepCopy = [
  { title: "Tell us about your business", description: "These details identify your seller account and one independent store." },
  { title: "Create your store identity", description: "Choose a readable name and an editable store address." },
  { title: "Add customer contact details", description: "Customers will continue order requests with you on WhatsApp." },
  { title: "Add a starter physical product", description: "Optional: add one product now or leave these fields blank and add your catalogue later." },
  { title: "Choose your fixed subscription term", description: "Selecting a plan records intent only. It does not charge you or grant dashboard access." },
] as const;

const stepLabels = ["Business", "Store", "Contact", "First product", "Plan"] as const;
const categoryOptions = [
  { value: "clothing", label: "Clothing & apparel" },
  { value: "jewellery", label: "Jewellery & accessories" },
  { value: "handmade", label: "Handmade & crafts" },
  { value: "home", label: "Home & lifestyle" },
  { value: "beauty", label: "Beauty & personal care" },
  { value: "food", label: "Food & pantry" },
  { value: "other-physical", label: "Other physical products" },
] as const;

type SlugState = "idle" | "checking" | "available" | "taken" | "network-error" | "unavailable";
type SaveState = "idle" | "saving" | "saved" | "error";

function StepHeading({ step }: { step: OnboardingStep }) {
  const copy = stepCopy[step - 1];
  return (
    <div className="onboarding-step-heading">
      <p>Step {step} of 5</p>
      <h2>{copy.title}</h2>
      <span>{copy.description}</span>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}

export function OnboardingWizard() {
  const [draft, setDraft] = useState<OnboardingDraft>(emptyOnboardingDraft);
  const draftRef = useRef(draft);
  const [step, setStep] = useState<OnboardingStep>(1);
  const [hydrated, setHydrated] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [localSaveState, setLocalSaveState] = useState<SaveState>("idle");
  const [syncState, setSyncState] = useState<SaveState>("idle");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"wizard" | "summary">("wizard");
  const [submission, setSubmission] = useState<"saved" | "local">("local");
  const [slugCheck, setSlugCheck] = useState<{ slug: string; state: SlugState }>({ slug: "", state: "idle" });
  const [slugRetry, setSlugRetry] = useState(0);
  const slugState = slugCheck.slug === draft.store.slug ? slugCheck.state : "idle";
  const [slugTouched, setSlugTouched] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function updateDraft(updater: (current: OnboardingDraft) => OnboardingDraft) {
    setDraft((current) => {
      const next = updater(current);
      draftRef.current = next;
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const local = readOnboardingDraft();
      if (local) {
        draftRef.current = local;
        setDraft(local);
        setStep(local.currentStep);
        setSlugTouched(Boolean(local.store.slug));
        setLocalSaveState("saved");
        setHydrated(true);
        return;
      }
      void loadOnboardingDraft().then((result) => {
        if (!active) return;
        if (result.ok && result.data?.draft) {
          const remote = result.data.draft;
          draftRef.current = remote;
          setDraft(remote);
          setStep(remote.currentStep);
          setSlugTouched(Boolean(remote.store.slug));
          setLocalSaveState(persistOnboardingDraft(remote) ? "saved" : "error");
          setSyncState("saved");
        } else if (result.ok) {
          setNotice("The saved setup response was incomplete. Your browser draft is still available; no store was created.");
        }
        setHydrated(true);
      }).catch(() => {
        if (!active) return;
        setNotice("The saved setup could not be loaded. You can continue with this browser draft; no store was created.");
        setHydrated(true);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const savingTimer = window.setTimeout(() => setLocalSaveState("saving"), 0);
    const timer = window.setTimeout(() => {
      const saved = persistOnboardingDraft(draftRef.current);
      setLocalSaveState(saved ? "saved" : "error");
    }, 300);
    return () => {
      window.clearTimeout(savingTimer);
      window.clearTimeout(timer);
    };
  }, [draft, hydrated]);

  useEffect(() => {
    if (!hydrated || step !== 2) return;
    const slug = draft.store.slug;
    if (!isValidStoreSlug(slug)) {
      const idleTimer = window.setTimeout(() => setSlugCheck({ slug, state: "idle" }), 0);
      return () => window.clearTimeout(idleTimer);
    }
    const controller = new AbortController();
    const checkingTimer = window.setTimeout(() => setSlugCheck({ slug, state: "checking" }), 0);
    const timer = window.setTimeout(() => {
      void checkStoreSlug(slug, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        if (result.ok && typeof result.data?.available === "boolean") {
          setSlugCheck({ slug, state: result.data.available ? "available" : "taken" });
        } else if (result.ok) {
          setSlugCheck({ slug, state: "unavailable" });
        } else if (result.code === "slug_taken") {
          setSlugCheck({ slug, state: "taken" });
        } else if (result.code === "network") {
          setSlugCheck({ slug, state: "network-error" });
        } else {
          setSlugCheck({ slug, state: "unavailable" });
        }
      });
    }, 450);
    return () => {
      window.clearTimeout(checkingTimer);
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [draft.store.slug, step, hydrated, slugRetry]);

  async function retrySave() {
    setSyncState("saving");
    setNotice("");
    const result = await saveOnboardingDraft(draftRef.current);
    if (result.ok && isOnboardingDraft(result.data?.draft)) {
      const synced = result.data.draft;
      draftRef.current = synced;
      setDraft(synced);
      persistOnboardingDraft(synced);
      setSyncState("saved");
    } else {
      setSyncState("error");
      setNotice(result.ok
        ? "The secure save response was incomplete. Your draft is preserved on this device; no store has been created."
        : "Couldn't save securely—Retry. Your draft is preserved on this device; no store has been created.");
    }
  }

  async function onContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    const current = draftRef.current;
    if (step === 5) {
      const allErrors = validateAllOnboarding(current);
      if (Object.keys(allErrors).length > 0) {
        const invalidStep = firstInvalidStep(current);
        setStep(invalidStep);
        setErrors(allErrors);
        setNotice("Some earlier steps need attention before setup can be reviewed.");
        window.setTimeout(() => focusFirstError(allErrors), 0);
        return;
      }
    } else {
      const stepErrors = validateOnboardingStep(step, current);
      if (step === 2 && isValidStoreSlug(current.store.slug)) {
        const currentSlugState = slugCheck.slug === current.store.slug ? slugCheck.state : "idle";
        if (currentSlugState === "taken") {
          stepErrors.slug = "This slug is already taken. Choose another.";
        } else if (currentSlugState !== "available") {
          stepErrors.slug = currentSlugState === "network-error"
            ? "Availability couldn't be checked. Retry the check or choose another slug before continuing."
            : currentSlugState === "unavailable"
              ? "The server must confirm this slug before you can continue."
              : "Wait for the current slug availability check to finish.";
        }
      }
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        focusFirstError(stepErrors);
        return;
      }
    }

    const nextStep: OnboardingStep = step === 5 ? 5 : (step + 1) as OnboardingStep;
    const nextDraft: OnboardingDraft = {
      ...current,
      currentStep: nextStep,
      furthestStep: Math.max(current.furthestStep, nextStep) as OnboardingStep,
      updatedAt: new Date().toISOString(),
    };
    if (!persistOnboardingDraft(nextDraft)) {
      setLocalSaveState("error");
      setNotice("Couldn't save—Retry. This browser could not store your draft, so nothing was advanced.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    setNotice("");
    setSyncState("saving");
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    setStep(nextStep);
    try {
      const result = step === 5
        ? await submitOnboardingDraft(nextDraft)
        : await saveOnboardingDraft(nextDraft);
      const confirmed = result.ok && Boolean(result.data?.draft) && (
        step !== 5 || (result.data && "accepted" in result.data && result.data.accepted === true)
      );
      if (confirmed) {
        const synced = result.data?.draft;
        if (synced && isOnboardingDraft(synced)) {
          draftRef.current = synced;
          setDraft(synced);
          persistOnboardingDraft(synced);
        }
        setSyncState("saved");
        if (step === 5) setSubmission("saved");
      } else {
        setSyncState("error");
        setNotice(result.ok
          ? step === 5
            ? "The setup response did not confirm acceptance. This summary is a browser draft only; no store or payment was created."
            : "The secure save response was incomplete. Your draft is preserved on this device; no store has been created."
          : step === 5
            ? "Couldn't save securely—Retry. This summary is a browser draft only; no store or payment was created."
            : "Couldn't save securely—Retry. Your draft is preserved on this device; no store has been created.");
        if (step === 5) setSubmission("local");
      }
      if (step === 5) setView("summary");
      window.scrollTo({ top: 0, behavior: "auto" });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function goBack() {
    if (step === 1) return;
    const previous = (step - 1) as OnboardingStep;
    setStep(previous);
    setErrors({});
    setNotice("");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function editStep(target: OnboardingStep) {
    setView("wizard");
    setStep(target);
    setErrors({});
    setNotice("");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function updateBusinessName(value: string) {
    updateDraft((current) => ({
      ...current,
      business: { ...current.business, name: value },
      store: {
        ...current.store,
        slug: slugTouched ? current.store.slug : slugify(current.store.displayName || value),
      },
    }));
  }

  function updateStoreName(value: string) {
    updateDraft((current) => ({
      ...current,
      store: {
        ...current.store,
        displayName: value,
        slug: slugTouched ? current.store.slug : slugify(value) || slugify(current.business.name),
      },
    }));
  }

  function updateLogo(file: File | undefined) {
    setLogoError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setLogoError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 1_000_000) {
      setLogoError("Choose an image smaller than 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      updateDraft((current) => ({
        ...current,
        store: { ...current.store, logo: { name: file.name, type: file.type, dataUrl: reader.result as string } },
      }));
    };
    reader.onerror = () => setLogoError("The image could not be read. Choose another file.");
    reader.readAsDataURL(file);
  }

  const selectedPlan = plans.find((plan) => plan.id === draft.plan);
  const saveLabel = localSaveState === "saving" || syncState === "saving"
    ? "Saving…"
    : localSaveState === "error" || syncState === "error"
      ? "Couldn't save—Retry"
      : syncState === "saved"
        ? "Saved"
        : localSaveState === "saved"
          ? "Saved on this device"
          : "Draft not saved yet";

  if (!hydrated) {
    return <FormAlert tone="info">Loading your saved setup draft. No store or payment has been started.</FormAlert>;
  }

  if (view === "summary") {
    return (
      <div className="onboarding-summary">
        <FormAlert tone={submission === "saved" ? "success" : "warning"}>
          {submission === "saved"
            ? "Setup information was saved. No payment has been made and dashboard access is not active."
            : "This summary is a browser draft only. Secure submission is unavailable; no store has been created."}
        </FormAlert>
        <div className="onboarding-summary-heading">
          <p>Setup review</p>
          <h2>Review your setup</h2>
          <span>Check the details before continuing to the separate subscription payment view.</span>
        </div>
        <div className="onboarding-summary-grid">
          <section><div className="onboarding-summary-title"><h3>Business</h3><button type="button" className="auth-text-button" onClick={() => editStep(1)}>Edit</button></div><dl><SummaryRow label="Business name" value={draft.business.name} /><SummaryRow label="Category" value={categoryOptions.find((option) => option.value === draft.business.category)?.label ?? draft.business.category} /><SummaryRow label="Contact person" value={draft.business.contactName} /></dl></section>
          <section><div className="onboarding-summary-title"><h3>Store</h3><button type="button" className="auth-text-button" onClick={() => editStep(2)}>Edit</button></div><dl><SummaryRow label="Display name" value={draft.store.displayName} /><SummaryRow label="Store address" value={draft.store.slug ? `beevo.in/store/${draft.store.slug}` : "Not set"} /><SummaryRow label="Description" value={draft.store.description || "Not provided"} /></dl></section>
          <section><div className="onboarding-summary-title"><h3>Contact</h3><button type="button" className="auth-text-button" onClick={() => editStep(3)}>Edit</button></div><dl><SummaryRow label="WhatsApp" value={`+91 ${draft.contact.whatsappNumber}`} /><SummaryRow label="Business email" value={draft.contact.businessEmail || "Not provided"} /><SummaryRow label="Business phone" value={draft.contact.businessPhone || "Not provided"} /></dl></section>
          <section><div className="onboarding-summary-title"><h3>Starter product</h3><button type="button" className="auth-text-button" onClick={() => editStep(4)}>Edit</button></div><dl><SummaryRow label="Product" value={draft.product.name || "Add later"} /><SummaryRow label="Price" value={draft.product.price ? `₹${draft.product.price}` : "Not provided"} /><SummaryRow label="Description" value={draft.product.description || "Not provided"} /></dl></section>
          <section className="onboarding-summary-plan"><div className="onboarding-summary-title"><h3>Plan intent</h3><button type="button" className="auth-text-button" onClick={() => editStep(5)}>Edit</button></div><dl><SummaryRow label="Fixed term" value={selectedPlan ? `${selectedPlan.term} · ${formatPrice(selectedPlan.price)}` : "Not selected"} /><SummaryRow label="Features" value="Same features on every plan" /><SummaryRow label="Renewal" value="Manual renewal; no automatic recurring billing" /></dl></section>
        </div>
        <div className="onboarding-summary-actions">
          <button type="button" className="button button-secondary" onClick={() => editStep(5)}><ArrowLeft size={17} aria-hidden="true" />Back to plan</button>
          <Link href="/onboarding/payment" className="button button-primary">Continue to subscription payment <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <p className="auth-fine-print">Plan selection records intent only. Payment requires a separate server-created order and verified confirmation.</p>
      </div>
    );
  }

  return (
    <div className="onboarding-wizard">
      <FormAlert tone="warning">Frontend preview: secure account sync and payment are not connected. Drafts stay in this browser; no store, account, or payment is created.</FormAlert>
      <nav className="onboarding-stepper" aria-label="Onboarding progress">
        <ol>
          {stepLabels.map((label, index) => {
            const number = (index + 1) as OnboardingStep;
            const complete = number < step;
            return (
              <li key={label} className={number === step ? "is-current" : complete ? "is-complete" : undefined}>
                {complete ? (
                  <button type="button" onClick={() => editStep(number)} aria-label={`Edit step ${number}: ${label}`}><span>{number}</span><small>{label}</small></button>
                ) : (
                  <span aria-current={number === step ? "step" : undefined}><span>{number}</span><small>{label}</small></span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="onboarding-save-row">
        <p role="status">{saveLabel}</p>
        {syncState === "error" || localSaveState === "error" ? <button type="button" className="auth-text-button" onClick={() => void retrySave()}>Retry save</button> : null}
      </div>
      {notice ? <FormAlert tone="warning">{notice}</FormAlert> : null}
      <form className="auth-form onboarding-form" onSubmit={onContinue} noValidate>
        <StepHeading step={step} />
        {step === 1 ? (
          <div className="onboarding-fields">
            <TextField id="businessName" name="businessName" label="Business name" value={draft.business.name} onChange={(event) => updateBusinessName(event.target.value)} error={errors.businessName} autoComplete="organization" required />
            <SelectField id="category" name="category" label="Business category" value={draft.business.category} onChange={(event) => updateDraft((current) => ({ ...current, business: { ...current.business, category: event.target.value } }))} error={errors.category} options={categoryOptions} placeholder="Select a category" required />
            <TextField id="contactName" name="contactName" label="Contact person's name" value={draft.business.contactName} onChange={(event) => updateDraft((current) => ({ ...current, business: { ...current.business, contactName: event.target.value } }))} error={errors.contactName} autoComplete="name" required />
          </div>
        ) : null}
        {step === 2 ? (
          <div className="onboarding-fields">
            <TextField id="storeName" name="storeName" label="Store display name" value={draft.store.displayName} onChange={(event) => updateStoreName(event.target.value)} error={errors.storeName} autoComplete="organization" required />
            <TextField id="slug" name="slug" label="Store slug" value={draft.store.slug} onChange={(event) => { setSlugTouched(true); updateDraft((current) => ({ ...current, store: { ...current.store, slug: event.target.value.toLowerCase() } })); }} error={errors.slug} hint="Lowercase letters, numbers, and single hyphens. You can edit the automatically generated slug." autoCapitalize="none" spellCheck={false} required />
            <div className="onboarding-store-address"><Store size={17} aria-hidden="true" /><span>beevo.in/store/{draft.store.slug || "your-slug"}</span></div>
            <div className={`onboarding-slug-status slug-${slugState}`} role="status">
              {slugState === "checking" ? "Checking availability…" : null}
              {slugState === "available" ? "Availability confirmed by the server for this slug." : null}
              {slugState === "taken" ? "This slug is already taken. Choose another." : null}
              {slugState === "network-error" ? "Availability couldn't be checked. Your draft is preserved; the server must confirm it before submission." : null}
              {slugState === "unavailable" ? "Availability isn't connected yet. No free-slug claim is made; the server must confirm it before submission." : null}
              {slugState === "idle" && isValidStoreSlug(draft.store.slug) ? "Enter a valid slug to check availability." : null}
            </div>
            {slugState === "network-error" || slugState === "unavailable" ? (
              <button type="button" className="auth-text-button onboarding-slug-retry" onClick={() => setSlugRetry((value) => value + 1)}>Retry availability check</button>
            ) : null}
            <TextField id="storeDescription" name="storeDescription" label="Short description (optional)" value={draft.store.description} onChange={(event) => updateDraft((current) => ({ ...current, store: { ...current.store, description: event.target.value } }))} hint="Up to 240 characters. Tell customers what your physical products are about." maxLength={240} />
            <div className="onboarding-logo-field">
              <label htmlFor="storeLogo">Store logo (optional)</label>
              <input id="storeLogo" name="storeLogo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => updateLogo(event.target.files?.[0])} />
              <p className="field-hint">JPG, PNG, or WebP, up to 1 MB. The preview stays in this browser draft until secure upload is connected.</p>
              {logoError ? <p className="field-error" role="alert">{logoError}</p> : null}
              {draft.store.logo ? <div className="onboarding-logo-preview"><Image src={draft.store.logo.dataUrl} alt="Selected store logo preview" width={64} height={64} unoptimized /><span>{draft.store.logo.name}</span><button type="button" className="auth-text-button" onClick={() => updateDraft((current) => ({ ...current, store: { ...current.store, logo: null } }))}><X size={15} aria-hidden="true" />Remove</button></div> : null}
            </div>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="onboarding-fields">
            <div className="onboarding-phone-field">
              <label htmlFor="whatsappNumber">WhatsApp number <span aria-hidden="true"> *</span></label>
              <div className="onboarding-phone-input"><span>+91</span><input id="whatsappNumber" name="whatsappNumber" type="tel" inputMode="numeric" autoComplete="tel-national" value={draft.contact.whatsappNumber} onChange={(event) => updateDraft((current) => ({ ...current, contact: { ...current.contact, whatsappNumber: event.target.value } }))} aria-invalid={errors.whatsappNumber ? true : undefined} aria-describedby={errors.whatsappNumber ? "whatsappNumber-error" : undefined} placeholder="98765 43210" required /></div>
              <p className="field-hint">Indian mobile number. Country code +91 is shown clearly.</p>
              {errors.whatsappNumber ? <p id="whatsappNumber-error" className="field-error" role="alert">{errors.whatsappNumber}</p> : null}
            </div>
            <TextField id="businessEmail" name="businessEmail" label="Business email (optional)" type="email" value={draft.contact.businessEmail} onChange={(event) => updateDraft((current) => ({ ...current, contact: { ...current.contact, businessEmail: event.target.value } }))} error={errors.businessEmail} autoComplete="email" />
            <TextField id="businessPhone" name="businessPhone" label="Business phone (optional)" type="tel" value={draft.contact.businessPhone} onChange={(event) => updateDraft((current) => ({ ...current, contact: { ...current.contact, businessPhone: event.target.value } }))} error={errors.businessPhone} autoComplete="tel" />
            <div className="onboarding-whatsapp-note"><MessageCircle size={19} aria-hidden="true" /><p>Customer order requests will open WhatsApp with you. Opening WhatsApp does not prove that a message was sent or delivered.</p></div>
          </div>
        ) : null}
        {step === 4 ? (
          <div className="onboarding-fields">
            <FormAlert tone="info">Leave all three fields blank to skip this step. You can add your full physical-product catalogue later.</FormAlert>
            <TextField id="productName" name="productName" label="Product name (optional)" value={draft.product.name} onChange={(event) => updateDraft((current) => ({ ...current, product: { ...current.product, name: event.target.value } }))} error={errors.productName} />
            <TextField id="productDescription" name="productDescription" label="Description (optional)" value={draft.product.description} onChange={(event) => updateDraft((current) => ({ ...current, product: { ...current.product, description: event.target.value } }))} hint="Physical product details only; no digital products or services." />
            <div className="onboarding-price-field"><label htmlFor="productPrice">Price in INR (optional)</label><div><span>₹</span><input id="productPrice" name="productPrice" type="text" inputMode="decimal" value={draft.product.price} onChange={(event) => updateDraft((current) => ({ ...current, product: { ...current.product, price: event.target.value } }))} aria-invalid={errors.productPrice ? true : undefined} aria-describedby={errors.productPrice ? "productPrice-error" : undefined} placeholder="899" /></div>{errors.productPrice ? <p id="productPrice-error" className="field-error" role="alert">{errors.productPrice}</p> : null}</div>
          </div>
        ) : null}
        {step === 5 ? (
          <div className="onboarding-fields">
            <fieldset className="onboarding-plan-fieldset" aria-describedby={errors.plan ? "plan-error" : undefined}>
              <legend>Choose one fixed term <span aria-hidden="true"> *</span></legend>
              <div className="onboarding-plan-options">
                {plans.map((plan) => (
                  <label key={plan.id} className={draft.plan === plan.id ? "is-selected" : undefined}>
                    <input type="radio" name="plan" value={plan.id} checked={draft.plan === plan.id} onChange={() => updateDraft((current) => ({ ...current, plan: plan.id as PlanId, paymentOrderId: null }))} />
                    <span className="onboarding-plan-radio" aria-hidden="true" />
                    <span className="onboarding-plan-copy"><strong>{formatPrice(plan.price)}<small> / {plan.term}</small></strong><span>{plan.description}</span></span>
                  </label>
                ))}
              </div>
              {errors.plan ? <p id="plan-error" className="field-error" role="alert">{errors.plan}</p> : null}
            </fieldset>
            <div className="onboarding-plan-features"><h3>Same features on every plan</h3><ul>{planFeatures.map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}</ul></div>
            <FormAlert tone="warning"><strong>No free plan or trial.</strong> Renewal is manual. Selecting a term does not charge you or activate your dashboard.</FormAlert>
          </div>
        ) : null}
        <div className="onboarding-actions">
          {step > 1 ? <button type="button" className="button button-secondary" onClick={goBack}><ArrowLeft size={17} aria-hidden="true" />Back</button> : <span />}
          <SubmitButton loading={submitting} loadingLabel={step === 5 ? "Reviewing…" : "Saving…"}>{step === 5 ? "Review setup" : "Continue"}{!submitting ? <ArrowRight size={17} aria-hidden="true" /> : null}</SubmitButton>
        </div>
      </form>
      <p className="auth-fine-print"><Upload size={14} aria-hidden="true" /> Back navigation preserves your entries. Refresh resumes the last browser draft.</p>
    </div>
  );
}
