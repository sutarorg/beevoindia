import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Create your seller account",
  description: "Create a BEEVO seller account, verify your email, and begin one independent physical-product store.",
  path: "/signup",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function SignupPage() {
  return (
    <AuthShell
      variant="signup"
      eyebrow="Seller signup"
      title="Create your seller account"
      description="Verify your email next, then set up one independent store and choose a fixed paid term."
    >
      <SignupForm />
    </AuthShell>
  );
}
