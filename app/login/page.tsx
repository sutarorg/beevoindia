import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Log in to your seller account",
  description: "Access your BEEVO seller account and continue verification, onboarding, renewal, or your dashboard.",
  path: "/login",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return (
    <AuthShell
      variant="login"
      eyebrow="Seller login"
      title="Log in to your seller account"
      description="Continue securely. We’ll resolve your account state on the server before choosing the next step."
    >
      <LoginForm initialNext={next} />
    </AuthShell>
  );
}
