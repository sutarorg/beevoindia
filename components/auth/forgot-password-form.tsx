"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "@/lib/integrations/account";
import { validateEmailField } from "@/lib/auth/validation";
import { integrationErrorMessage } from "@/lib/auth/ui";
import { FormAlert, SubmitButton, TextField } from "./form-controls";
import { useCooldown } from "./use-cooldown";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const cooldown = useCooldown();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || cooldown.remaining > 0) return;
    const issue = validateEmailField(email);
    if (issue) {
      setFieldError(issue);
      return;
    }
    setLoading(true);
    setFieldError("");
    setFormError("");
    try {
      const result = await requestPasswordReset({ email: email.trim() });
      if (result.ok && result.data?.accepted === true) {
        setAccepted(true);
        cooldown.start(30);
      } else if (result.ok) {
        setFormError("The reset request was not confirmed. No account or email change was made; please try again.");
      } else {
        if (result.code === "rate_limited") cooldown.start(result.retryAfter ?? 30);
        setFormError(integrationErrorMessage(result, "We couldn't request reset instructions. Please try again."));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-form">
      {accepted ? <FormAlert tone="success">If an account exists for this email, reset instructions will be sent.</FormAlert> : null}
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <TextField
          id="email"
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setFieldError(""); setAccepted(false); }}
          error={fieldError}
          hint="We’ll use this only to request a password reset."
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@business.com"
          required
        />
        <SubmitButton loading={loading} loadingLabel="Requesting…" disabled={cooldown.remaining > 0}>
          {accepted ? "Resend reset instructions" : "Send reset instructions"}
        </SubmitButton>
      </form>
      {cooldown.remaining > 0 ? <p className="auth-cooldown" role="status">You can request another link in {cooldown.remaining} seconds.</p> : null}
      <p className="auth-fine-print">For your privacy, this page does not tell you whether an account exists.</p>
      <p className="auth-switch"><Link href="/login">Back to login</Link></p>
    </div>
  );
}
