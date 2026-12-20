import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Set up your BEEVO seller store",
  description: "Complete the five-step BEEVO seller onboarding journey for one independent physical-product store.",
  path: "/onboarding",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function OnboardingPage() {
  return (
    <AuthShell
      variant="onboarding"
      eyebrow="Seller onboarding"
      title="Set up your seller store"
      description="Five focused steps, with your entries preserved as you go. Email verification and server-side account checks are required before protected access."
      wide
    >
      <OnboardingWizard />
    </AuthShell>
  );
}
