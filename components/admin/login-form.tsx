"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { adminLogin } from "@/lib/admin/client";
import { safeAdminDestination, validateAdminLogin } from "@/lib/admin/validation";
import { focusFirstError } from "@/lib/auth/ui";
import { PasswordField, TextField } from "@/components/auth/form-controls";

const genericFailure = "We couldn’t log you in. Check your email and password and try again.";
const serviceFailure = "The secure admin service is temporarily unavailable. No admin access or change was confirmed; try again.";

export function AdminLoginForm({ initialNext = "/admin" }: { initialNext?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateAdminLogin({ email: email.trim(), password, next: initialNext });
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }
    submitting.current = true;
    setLoading(true);
    setFormError("");
    setErrors({});
    try {
      const result = await adminLogin({ email: email.trim(), password, next: initialNext });
      if (!result.ok) {
        const serviceCodes = new Set(["not_configured", "network", "invalid_response", "registry_unavailable", "service_unavailable"]);
        setFormError(result.code === "rate_limited"
          ? "Too many attempts. Wait before trying again; your entries are preserved."
          : serviceCodes.has(result.code) ? serviceFailure : genericFailure);
        return;
      }
      const destination = safeAdminDestination(result.data.destination, window.location.origin);
      if (!destination) {
        setFormError("Login was confirmed, but the admin destination could not be verified. Please try again; no admin data was loaded.");
        return;
      }
      router.push(destination);
      router.refresh();
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return <form className="admin-login-form" onSubmit={onSubmit} noValidate>
    {formError ? <div className="admin-login-error" role="alert"><LockKeyhole size={18} aria-hidden="true" /><div><strong>Admin sign-in was not completed</strong><p>{formError}</p></div></div> : null}
    <TextField id="email" name="email" label="Work email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: "" })); }} error={errors.email} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
    <PasswordField id="password" name="password" label="Password" value={password} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: "" })); }} error={errors.password} autoComplete="current-password" required />
    <button type="submit" className="admin-button admin-button-primary admin-login-submit" disabled={loading} aria-busy={loading || undefined}>{loading ? <LoaderCircle className="admin-spinner" size={17} aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}{loading ? "Checking secure access…" : "Sign in to admin"}{!loading ? <ArrowRight size={17} aria-hidden="true" /> : null}</button>
    <div className="admin-login-assurance"><ShieldCheck size={18} aria-hidden="true" /><p>Access requires a verified account and an enabled server-side <code>super_admin</code> registry entry. This page never creates or promotes administrators.</p></div>
    <p className="admin-login-help">Need access? Use the controlled administrator provisioning procedure. <Link href="/contact">Contact BEEVO support</Link>.</p>
  </form>;
}
