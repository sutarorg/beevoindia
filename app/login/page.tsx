import type { Metadata } from "next";
import { AccountAccess } from "@/components/account-access";
import { Breadcrumbs } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({
  title: "Log in to BEEVO",
  description: "Get help accessing your BEEVO seller account securely.",
  path: "/login",
});
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default function LoginPage() {
  return <><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Log in" }]} /><AccountAccess mode="login" /></>;
}
