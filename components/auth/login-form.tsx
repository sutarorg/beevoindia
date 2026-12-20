"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { loginSeller } from "@/lib/integrations/account";
import { isSafeInternalNext, safeInternalNext } from "@/lib/auth/safe-next";
import { validateLogin } from "@/lib/auth/validation";
import { focusFirstError, integrationErrorMessage, withNext } from "@/lib/auth/ui";
import { FormAlert, PasswordField, SubmitButton, TextField } from "./form-controls";

export function LoginForm({ initialNext }: { initialNext?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const displayNext = safeInternalNext(initialNext, "/onboarding", "https://beevo.in");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateLogin({ email, password });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setFormError("");
    setErrors({});
    const origin = window.location.origin;
    const requestedNext = safeInternalNext(initialNext, "/onboarding", origin);
    try {
      const result = await loginSeller({ email: email.trim(), password, next: requestedNext });
      if (!result.ok) {
        const fallback = result.code === "invalid_credentials"
          ? "We couldn't log you in. Check your email and password and try again."
          : result.code === "account_lookup_failed"
            ? "We couldn't determine your account destination. Your entries are preserved; try again."
            : "We couldn't log you in. Your entries are preserved; try again.";
        setFormError(integrationErrorMessage(result, fallback));
        return;
      }
      const rawDestination = result.data?.destination;
      if (typeof rawDestination !== "string" || !isSafeInternalNext(rawDestination, origin)) {
        setFormError("Login was confirmed, but the account destination could not be determined. Please try again; no duplicate store flow was started.");
        return;
      }
      // The account resolver owns the final destination. A client-supplied
      // `next` is only a request hint and must never become the fallback.
      const destination = safeInternalNext(rawDestination, "/onboarding", origin);
      router.push(destination);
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
        autoComplete="current-password"
        labelAction={<Link href={withNext("/forgot-password", displayNext)}>Forgot password?</Link>}
        required
      />
      <SubmitButton loading={loading} loadingLabel="Logging in…">Log in</SubmitButton>
      <p className="auth-switch">New to BEEVO? <Link href={withNext("/signup", displayNext)}>Create a seller account</Link></p>
      <p className="auth-fine-print">We’ll use the server account resolver to choose verification, onboarding, renewal, or your dashboard.</p>
      <p className="auth-fine-print">Don’t share your password or verification code with support.</p>
    </form>
  );
}
