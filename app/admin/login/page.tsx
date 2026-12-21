import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { AdminLoginForm } from "@/components/admin/login-form";
import { safeAdminDestination } from "@/lib/admin/validation";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const params = await searchParams;
  const requested = typeof params.next === "string" ? params.next : "/admin";
  const next = safeAdminDestination(requested, "https://beevo.in") ?? "/admin";
  return <div className="admin-login-shell">
    <header className="admin-login-top"><Logo inverse /><span className="admin-boundary-badge"><ShieldCheck size={15} aria-hidden="true" />Restricted operations</span></header>
    <div className="admin-login-layout">
      <section className="admin-login-intro" aria-labelledby="admin-login-intro-title"><p className="admin-eyebrow">BEEVO · Super-admin operations</p><h1 id="admin-login-intro-title">One verified identity.<br />One controlled workspace.</h1><p>Manage seller stores, subscriptions, operational diagnostics, and audited interventions without exposing the public storefront to administrative controls.</p><ul><li><ShieldCheck size={17} aria-hidden="true" />Server-verified Auth identity and exact UUID registry entry</li><li><ShieldCheck size={17} aria-hidden="true" />Separate platform receipts and seller-reported order records</li><li><ShieldCheck size={17} aria-hidden="true" />Confirmed, reasoned, and audited high-risk actions</li></ul><div className="admin-login-security-note"><strong>Deny by default</strong><span>No browser role flags, email-domain inference, public signup, or hidden-URL security.</span></div></section>
      <section className="admin-login-card" aria-labelledby="admin-login-title"><div className="admin-login-card-heading"><p className="admin-eyebrow">Restricted access</p><h2 id="admin-login-title">Sign in to the admin workspace</h2><p>Use the credentials for your verified administrator account. Failed sign-in does not reveal whether an account is registered.</p></div><AdminLoginForm initialNext={next} /><div className="admin-login-footer"><Link href="/"><ArrowLeft size={15} aria-hidden="true" />Back to public BEEVO</Link><span>© 2026 BEEVO</span></div></section>
    </div>
  </div>;
}
