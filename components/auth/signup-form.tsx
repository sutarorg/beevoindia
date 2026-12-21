"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Check, Circle } from "lucide-react";
import { signupSeller } from "@/lib/integrations/account";
import { passwordCriteria, validateSignup } from "@/lib/auth/validation";
import { writeVerificationEmail } from "@/lib/auth/draft";
import { formatPrice, plans } from "@/lib/site";
import { focusFirstError, integrationErrorMessage } from "@/lib/auth/ui";
import { CheckboxField, FormAlert, PasswordField, SubmitButton, TextField } from "./form-controls";

export function SignupForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const criteria = passwordCriteria(password);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateSignup({ email, password, consent });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setFormError("");
    setErrors({});
    try {
      const result = await signupSeller({ email: email.trim(), password, consent: true });
      if (result.ok && result.data?.verificationRequired === true) {
        writeVerificationEmail(email.trim());
        router.push("/verify-email");
        return;
      }
      if (result.ok && result.data?.verificationRequired === false) {
        // Supabase may auto-confirm a new email. That is a verified identity,
        // but onboarding still goes through the normal login/account resolver.
        router.push(result.data.destination);
        return;
      }
      if (result.ok) {
        setFormError("The account response did not confirm email verification. No onboarding access was granted; please log in to continue.");
      } else {
        setFormError(integrationErrorMessage(result, "We couldn't create your seller account. Your entries are preserved; try again."));
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <TextField
        id="email"
        name="email"
        label="Email address"
        type="email"
        value={email}
        onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: "" })); }}
        error={errors.email}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="you@business.com"
        required
      />
      <PasswordField
        id="password"
        name="password"
        label="Password"
        value={password}
        onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: "" })); }}
        error={errors.password}
        hint="Use 8–72 characters with at least one letter and one number."
        autoComplete="new-password"
        required
      />
      <ul className="auth-password-criteria" aria-label="Password requirements">
        <li className={criteria.length ? "is-met" : undefined}>{criteria.length ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}8–72 characters</li>
        <li className={criteria.letter ? "is-met" : undefined}>{criteria.letter ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}At least one letter</li>
        <li className={criteria.number ? "is-met" : undefined}>{criteria.number ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}At least one number</li>
      </ul>
      <CheckboxField id="consent" checked={consent} onChange={setConsent} error={errors.consent}>
        I agree to the <Link href="/terms">Terms</Link> and acknowledge the <Link href="/privacy">Privacy Policy</Link>.
      </CheckboxField>
      <div className="auth-pricing-note"><strong>No free plan or trial.</strong> Paid plans start at {formatPrice(plans[0].price)} for 1 month. You will choose a fixed term during onboarding.</div>
      <SubmitButton loading={loading} loadingLabel="Creating account…">Create seller account</SubmitButton>
      <p className="auth-switch">Already have a seller account? <Link href="/login">Log in</Link></p>
      <p className="auth-fine-print">Only your email and password are needed now. Business and store details come after verification.</p>
    </form>
  );
}
