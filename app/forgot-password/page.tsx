import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Reset your BEEVO password",
  description: "Request password reset instructions for your BEEVO seller account without revealing account existence.",
  path: "/forgot-password",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      variant="recovery"
      eyebrow="Password recovery"
      title="Reset your password"
      description="Enter your email address. If an account exists, we’ll send reset instructions without revealing whether it does."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
