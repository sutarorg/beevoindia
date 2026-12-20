"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getVerificationStatus, resendVerification } from "@/lib/integrations/account";
import { readVerificationEmail, writeVerificationEmail } from "@/lib/auth/draft";
import { safeInternalNext } from "@/lib/auth/safe-next";
import { validateEmailField } from "@/lib/auth/validation";
import { integrationErrorMessage } from "@/lib/auth/ui";
import { FormAlert, SubmitButton, TextField } from "./form-controls";
import { useCooldown } from "./use-cooldown";

type VerifyView = "pending" | "already_verified" | "invalid" | "expired" | "missing" | "unavailable";

export function VerifyEmail({ initialState, initialNext }: { initialState?: string; initialNext?: string }) {
  const [email, setEmail] = useState("");
  const [view, setView] = useState<VerifyView>("pending");
  const [destination, setDestination] = useState("/onboarding");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const cooldown = useCooldown();
  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const savedEmail = readVerificationEmail();
      if (savedEmail) setEmail(savedEmail);
      if (initialState && ["invalid", "expired", "missing", "unavailable"].includes(initialState)) {
        setView(initialState as VerifyView);
        return;
      }
      void getVerificationStatus().then((result) => {
        if (!active) return;
        if (!result.ok) {
          setView("unavailable");
          return;
        }
        const status = result.data?.status;
        if (status === "already_verified") {
          setView("already_verified");
          const fallback = safeInternalNext(initialNext, "/onboarding", window.location.origin);
          setDestination(safeInternalNext(result.data?.destination, fallback, window.location.origin));
        } else if (status === "pending" || status === "invalid" || status === "expired" || status === "missing" || status === "unavailable") {
          setView(status);
        } else {
          setView("unavailable");
        }
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initialState, initialNext]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || cooldown.remaining > 0) return;
    const issue = validateEmailField(email);
    if (issue) {
      setFieldError(issue);
      emailInput.current?.focus();
      return;
    }
    submitting.current = true;
    setLoading(true);
    setFieldError("");
    setFormError("");
    try {
      const result = await resendVerification({ email: email.trim() });
      if (result.ok && result.data?.accepted === true) {
        writeVerificationEmail(email.trim());
        setAccepted(true);
        cooldown.start(30);
      } else if (result.ok) {
        setFormError("The resend request was not confirmed. No email was sent or verified; please try again.");
      } else {
        if (result.code === "rate_limited") cooldown.start(result.retryAfter ?? 30);
        setFormError(integrationErrorMessage(result, "We couldn't resend the verification link. Please try again."));
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  if (view === "already_verified") {
    return (
      <div className="auth-form">
        <FormAlert tone="success" title="Email verified">Your seller email is verified. Continue to the next account step.</FormAlert>
        <Link href={destination} className="button button-primary auth-submit">Continue to onboarding</Link>
        <p className="auth-switch"><Link href="/login">Back to login</Link></p>
      </div>
    );
  }

  const negativeCopy = view === "missing"
    ? "This verification link is missing its confirmation code. Request a new link below."
    : view === "invalid" || view === "expired"
      ? "This verification link is invalid or expired. Request a new link below."
      : view === "unavailable"
        ? "We couldn't check your verification status. No verification claim was made; you can request a new link below."
        : null;

  return (
    <div className="auth-form">
      {negativeCopy ? <FormAlert tone={view === "unavailable" ? "warning" : "error"}>{negativeCopy}</FormAlert> : null}
      <p className="auth-verify-copy">If you just created a seller account, use the confirmation link in your email. Verification is required before onboarding and protected seller access.</p>
      {email ? <p className="auth-current-email">Account email: <strong>{email}</strong></p> : null}
      {accepted ? <FormAlert tone="success">Resend request accepted. Check your inbox; this does not confirm delivery or reading.</FormAlert> : null}
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <TextField
          id="verify-email"
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setFieldError(""); setAccepted(false); }}
          error={fieldError}
          hint="Edit this address if you used a different email during signup."
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          ref={emailInput}
        />
        <SubmitButton loading={loading} loadingLabel="Requesting…" disabled={cooldown.remaining > 0}>Resend verification link</SubmitButton>
      </form>
      {cooldown.remaining > 0 ? <p className="auth-cooldown" role="status">You can request another link in {cooldown.remaining} seconds.</p> : null}
      <div className="auth-secondary-actions">
        <button type="button" className="auth-text-button" onClick={() => { emailInput.current?.focus(); emailInput.current?.select(); }}>Use a different email</button>
        <Link href="/login">Wrong email? Log in with a different account</Link>
      </div>
      <p className="auth-fine-print">Check your spam, junk, and promotions folders. A send request does not prove that a message was delivered or read.</p>
      <p className="auth-switch"><Link href="/login">Back to login</Link></p>
    </div>
  );
}
