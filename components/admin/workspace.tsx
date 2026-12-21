"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CreditCard, LayoutDashboard, ListChecks, Mail, MessageSquare, Radio, ScrollText, ShieldCheck, Store, Users, Wallet, X } from "lucide-react";
import type { AdminSection, AdminSession } from "@/lib/admin/contracts";
import { ADMIN_SECTIONS, adminSectionLabel, isAdminSection } from "@/lib/admin/sections";
import { LogoMark } from "@/components/logo";
import { formatAdminDate } from "./primitives";
import { AdminOverviewSection } from "./overview";
import { AdminSellerSection } from "./seller-section";
import { AdminSubscriptionSection } from "./subscription-section";
import { AdminJobSection } from "./job-section";
import { AdminAuditSection, AdminContactsSection, AdminEmailSection, AdminPaymentsSection, AdminRegistrySection, AdminWebhooksSection } from "./read-only-sections";

const icons = { overview: LayoutDashboard, sellers: Store, subscriptions: CreditCard, payments: Wallet, contacts: MessageSquare, email: Mail, jobs: ListChecks, webhooks: Radio, registry: Users, audit: ScrollText } as const;

export function AdminWorkspace({ session, initialSection }: { session: AdminSession; initialSection: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const requested = searchParams.get("section") ?? initialSection;
  const section: AdminSection = isAdminSection(requested) ? requested : "overview";
  const navigate = (destination: AdminSection) => {
    setMobileNavOpen(false);
    router.push(`/admin?section=${destination}`);
  };
  return <div className="admin-shell">
    <a className="admin-skip-link" href="#admin-workspace-content">Skip to admin workspace</a>
    <header className="admin-topbar"><div className="admin-topbar-brand"><Link href="/admin" className="admin-brand" aria-label="BEEVO admin overview"><span className="logo-inverse"><LogoMark /></span><span><strong>BEEVO</strong><small>ADMIN OPERATIONS</small></span></Link><span className="admin-environment"><ShieldCheck size={14} aria-hidden="true" />{session.environment} · server session</span></div><button type="button" className="admin-nav-toggle" aria-expanded={mobileNavOpen} aria-controls="admin-navigation" onClick={() => setMobileNavOpen((value) => !value)}>{mobileNavOpen ? <X size={20} aria-hidden="true" /> : <span className="admin-menu-lines" aria-hidden="true"><i /><i /><i /></span>}<span>Sections</span></button><div className="admin-session-identity"><span className="admin-session-avatar" aria-hidden="true">{session.admin.displayName?.charAt(0) ?? session.admin.email.charAt(0).toUpperCase()}</span><div><strong>{session.admin.displayName ?? "Verified administrator"}</strong><span>{session.admin.email}</span><small>Session checked {formatAdminDate(session.sessionFreshness)}</small></div></div></header>
    <div className="admin-shell-body"><aside className={`admin-sidebar ${mobileNavOpen ? "admin-sidebar-open" : ""}`} id="admin-navigation"><div className="admin-sidebar-heading"><span>Workspace</span><small>Server-authorized</small></div><nav aria-label="Admin sections"><ul>{ADMIN_SECTIONS.map((item) => { const Icon = icons[item.id]; const active = section === item.id; return <li key={item.id}><Link href={`/admin?section=${item.id}`} aria-current={active ? "page" : undefined} onClick={() => setMobileNavOpen(false)} className={active ? "admin-nav-active" : undefined}><Icon size={17} aria-hidden="true" /><span>{item.label}</span>{active ? <span className="admin-nav-current">Current</span> : null}</Link></li>; })}</ul></nav><div className="admin-sidebar-note"><ShieldCheck size={17} aria-hidden="true" /><p><strong>Deny by default</strong><br />Identity and registry checks are performed on the server. No browser role flag grants access.</p></div></aside>{mobileNavOpen ? <button type="button" className="admin-nav-scrim" aria-label="Close section navigation" onClick={() => setMobileNavOpen(false)} /> : null}<div className="admin-workspace-main" id="admin-workspace-content" tabIndex={-1}><div className="admin-section-breadcrumb"><span>Admin operations</span><span aria-hidden="true">/</span><strong>{adminSectionLabel(section)}</strong></div>{section === "overview" ? <AdminOverviewSection onNavigate={navigate} /> : null}{section === "sellers" ? <AdminSellerSection /> : null}{section === "subscriptions" ? <AdminSubscriptionSection /> : null}{section === "payments" ? <AdminPaymentsSection /> : null}{section === "contacts" ? <AdminContactsSection /> : null}{section === "email" ? <AdminEmailSection /> : null}{section === "jobs" ? <AdminJobSection /> : null}{section === "webhooks" ? <AdminWebhooksSection /> : null}{section === "registry" ? <AdminRegistrySection /> : null}{section === "audit" ? <AdminAuditSection /> : null}<footer className="admin-workspace-footer"><span>BEEVO · Restricted operations</span><span>Operational data comes only from connected server services. Unavailable sources remain explicit.</span></footer></div></div>
  </div>;
}
