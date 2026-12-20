import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-controls";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "BEEVO seller dashboard",
  description: "Seller dashboard destination for a verified BEEVO account and active subscription.",
  path: "/dashboard",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function DashboardPage() {
  return (
    <AuthShell
      variant="onboarding"
      eyebrow="Seller dashboard"
      title="Your seller dashboard"
      description="Verified account, store, and subscription data will appear here after the Prompt 6 server connection."
    >
      <div className="auth-form">
        <FormAlert tone="warning">Dashboard data is not connected in this frontend phase. No seller records or active entitlement are shown.</FormAlert>
        <Link href="/onboarding/payment" className="button button-primary auth-submit">Back to subscription payment</Link>
        <p className="auth-switch"><Link href="/login">Back to login</Link></p>
      </div>
    </AuthShell>
  );
}
