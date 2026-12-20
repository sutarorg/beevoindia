import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmail } from "@/components/auth/verify-email";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Verify your BEEVO email",
  description: "Check your inbox, resend a BEEVO verification link, or continue after your seller email is verified.",
  path: "/verify-email",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ state?: string | string[]; next?: string | string[] }> }) {
  const params = await searchParams;
  const state = typeof params.state === "string" ? params.state : undefined;
  const next = typeof params.next === "string" ? params.next : undefined;
  return (
    <AuthShell
      variant="verification"
      eyebrow="Email verification"
      title="Check your inbox"
      description="Verify your seller email before onboarding. You can resend a link or use a different account email."
    >
      <VerifyEmail initialState={state} initialNext={next} />
    </AuthShell>
  );
}
