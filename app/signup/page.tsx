import type { Metadata } from "next";
import { AccountAccess } from "@/components/account-access";
import { Breadcrumbs } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Start selling with BEEVO",
  description: "Begin the BEEVO account and independent-store setup journey for your physical products.",
  path: "/signup",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function SignupPage() {
  return <><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Start selling" }]} /><AccountAccess mode="signup" /></>;
}
