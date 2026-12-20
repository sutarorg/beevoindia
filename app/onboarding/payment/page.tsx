import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SubscriptionPayment } from "@/components/onboarding/subscription-payment";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Pay for your BEEVO subscription",
  description: "Review a fixed BEEVO subscription term and continue to a separate server-verified subscription payment.",
  path: "/onboarding/payment",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function OnboardingPaymentPage() {
  return (
    <AuthShell
      variant="onboarding"
      eyebrow="Subscription payment"
      title="Activate your fixed term"
      description="Review the exact BEEVO subscription charge. Payment is separate from setup, and access stays locked until server verification."
      wide
    >
      <SubscriptionPayment />
    </AuthShell>
  );
}
