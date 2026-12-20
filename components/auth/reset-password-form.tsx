"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Circle } from "lucide-react";
import { getRecoveryStatus, updatePassword } from "@/lib/integrations/account";
import { passwordCriteria, validateResetPassword } from "@/lib/auth/validation";
import { focusFirstError, integrationErrorMessage } from "@/lib/auth/ui";
import { FormAlert, PasswordField, SubmitButton } from "./form-controls";

type ResetView = "loading" | "valid" | "invalid" | "expired" | "missing" | "unavailable" | "success";

const negativeStates: ResetView[] = ["invalid", "expired", "missing", "unavailable"];

export function ResetPasswordForm({ initialState }: { initialState?: string }) {
  const [view, setView] = useState<ResetView>("loading");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const criteria = passwordCriteria(password);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      if (initialState && negativeStates.includes(initialState as ResetView)) {
        setView(initialState as ResetView);
        return;
      }
      void getRecoveryStatus().then((result) => {
        if (!active) return;
        if (!result.ok) {
          setView("unavailable");
          return;
        }
        const status = result.data?.status;
        if (status === "valid") setView("valid");
        else if (status === "invalid" || status === "expired" || status === "missing") setView(status);
        else setView("unavailable");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initialState]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateResetPassword(password, confirmation);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setFormError("");
    try {
      const result = await updatePassword({ password });
      if (result.ok && result.data?.updated === true) {
        setView("success");
      } else if (result.ok) {
        setFormError("The password update was not confirmed. No password was changed; please try again.");
      } else if (result.code === "invalid_link" || result.code === "expired_link") {
        setView(result.code === "expired_link" ? "expired" : "invalid");
      } else {
        setFormError(integrationErrorMessage(result, "We couldn't update your password. Your entries are preserved; try again."));
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  if (view === "loading") {
    return <FormAlert tone="info">Checking your secure recovery link. No password has been changed.</FormAlert>;
  }

  if (view === "success") {
    return (
      <div className="auth-form">
        <FormAlert tone="success" title="Password updated">Your password has been updated. Log in with your new password.</FormAlert>
        <Link href="/login" className="button button-primary auth-submit">Continue to login</Link>
      </div>
    );
  }

  if (view !== "valid") {
    const copy = view === "missing"
      ? "This recovery link is missing its secure session. Request a new reset email to continue."
      : view === "unavailable"
        ? "The secure recovery service is unavailable. No password was changed; request a new reset email or try again later."
        : "This recovery link is invalid or expired. Request a new reset email to continue.";
    return (
      <div className="auth-form">
        <FormAlert tone={view === "unavailable" ? "warning" : "error"}>{copy}</FormAlert>
        <Link href="/forgot-password" className="button button-primary auth-submit">Request a new reset email</Link>
        <p className="auth-switch"><Link href="/login">Back to login</Link></p>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}
      <PasswordField
        id="password"
        name="password"
        label="New password"
        value={password}
        onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: "" })); }}
        error={errors.password}
        hint="Use 8–72 characters with at least one letter and one number."
        autoComplete="new-password"
        required
      />
      <ul className="auth-password-criteria" aria-label="New password requirements">
        <li className={criteria.length ? "is-met" : undefined}>{criteria.length ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}8–72 characters</li>
        <li className={criteria.letter ? "is-met" : undefined}>{criteria.letter ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}At least one letter</li>
        <li className={criteria.number ? "is-met" : undefined}>{criteria.number ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}At least one number</li>
      </ul>
      <PasswordField
        id="confirmPassword"
        name="confirmPassword"
        label="Confirm new password"
        value={confirmation}
        onChange={(event) => { setConfirmation(event.target.value); setErrors((current) => ({ ...current, confirmPassword: "" })); }}
        error={errors.confirmPassword}
        autoComplete="new-password"
        required
      />
      {confirmation ? <p className={password === confirmation ? "auth-match is-match" : "auth-match"} role="status">{password === confirmation ? "Passwords match." : "Passwords do not match yet."}</p> : null}
      <SubmitButton loading={loading} loadingLabel="Updating password…">Update password</SubmitButton>
      <p className="auth-switch"><Link href="/login">Back to login</Link></p>
    </form>
  );
}
