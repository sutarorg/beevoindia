import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Choose a new BEEVO password",
  description: "Use a secure recovery link to choose a new password for your BEEVO seller account.",
  path: "/reset-password",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ state?: string | string[] }> }) {
  const params = await searchParams;
  const state = typeof params.state === "string" ? params.state : undefined;
  return (
    <AuthShell
      variant="recovery"
      eyebrow="Secure recovery"
      title="Choose a new password"
      description="Use the latest recovery link, then confirm your new password. We’ll only show success after the server confirms the update."
    >
      <ResetPasswordForm initialState={state} />
    </AuthShell>
  );
}
