"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  BarChart3,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const mainDestinations = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, match: (path: string) => path === "/dashboard" },
  { label: "Orders", href: "/dashboard/orders", icon: ClipboardList, match: (path: string) => path.startsWith("/dashboard/orders") },
  { label: "Products", href: "/dashboard/products", icon: Package, match: (path: string) => path.startsWith("/dashboard/products") || path.startsWith("/dashboard/categories") || path.startsWith("/dashboard/discounts") },
  { label: "Store", href: "/dashboard/store", icon: Store, match: (path: string) => path.startsWith("/dashboard/store") },
  { label: "Insights", href: "/dashboard/analytics", icon: BarChart3, match: (path: string) => path.startsWith("/dashboard/analytics") },
  { label: "Settings", href: "/dashboard/account", icon: Settings, match: (path: string) => path.startsWith("/dashboard/account") || path.startsWith("/dashboard/subscription") },
] as const;

const productLinks = [
  { label: "Products", href: "/dashboard/products" },
  { label: "Categories", href: "/dashboard/categories" },
  { label: "Discounts", href: "/dashboard/discounts" },
];
const settingsLinks = [
  { label: "Account", href: "/dashboard/account" },
  { label: "Security", href: "/dashboard/account/security" },
  { label: "Notifications", href: "/dashboard/account/notifications" },
  { label: "Subscription", href: "/dashboard/subscription" },
];
const insightLinks = [
  { label: "Overview", href: "/dashboard/analytics" },
  { label: "Sales", href: "/dashboard/analytics/sales" },
  { label: "Traffic", href: "/dashboard/analytics/traffic" },
  { label: "Products", href: "/dashboard/analytics/products" },
  { label: "Conversion", href: "/dashboard/analytics/conversion" },
];
const storeLinks = [
  { label: "Control centre", href: "/dashboard/store" },
  { label: "Branding", href: "/dashboard/store/branding" },
  { label: "Settings", href: "/dashboard/store/settings" },
  { label: "Policies", href: "/dashboard/store/policies" },
  { label: "Shipping", href: "/dashboard/store/shipping" },
  { label: "Preview", href: "/dashboard/store/preview" },
];

function navigationLinks(pathname: string, links: Array<{ label: string; href: string }>, label: string) {
  return (
    <nav className="seller-subnav" aria-label={label}>
      {links.map((link) => {
        const catalogueLink = link.href === "/dashboard/products" || link.href === "/dashboard/categories" || link.href === "/dashboard/discounts";
        const active = pathname === link.href
          || (catalogueLink && pathname.startsWith(`${link.href}/`))
          || (link.href === "/dashboard/account" && pathname === "/dashboard/account/profile-photo");
        return <Link key={link.href} href={link.href} className={cn("seller-subnav-link", active && "is-active")} aria-current={active ? "page" : undefined}>{link.label}</Link>;
      })}
    </nav>
  );
}

function SellerNavigation({ pathname, collapsed = false, mobile = false, onNavigate }: { pathname: string; collapsed?: boolean; mobile?: boolean; onNavigate?: () => void }) {
  return (
    <div className={cn("seller-navigation", collapsed && "is-collapsed")}>
      <nav className="seller-mainnav" aria-label={mobile ? "Mobile seller navigation" : "Seller navigation"}>
        {mainDestinations.map((destination) => {
          const Icon = destination.icon;
          const active = destination.match(pathname);
          return (
            <div className="seller-mainnav-group" key={destination.href}>
              <Link href={destination.href} className={cn("seller-mainnav-link", active && "is-active")} aria-current={active ? "page" : undefined} aria-label={collapsed ? destination.label : undefined} onClick={onNavigate}>
                <Icon size={19} aria-hidden="true" /><span>{destination.label}</span><ChevronRight className="seller-mainnav-chevron" size={15} aria-hidden="true" />
              </Link>
              {destination.label === "Products" ? navigationLinks(pathname, productLinks, "Products subnavigation") : null}
              {destination.label === "Insights" ? navigationLinks(pathname, insightLinks, "Insights subnavigation") : null}
              {destination.label === "Store" ? navigationLinks(pathname, storeLinks, "Store subnavigation") : null}
              {destination.label === "Settings" ? navigationLinks(pathname, settingsLinks, "Settings subnavigation") : null}
            </div>
          );
        })}
      </nav>
      <div className="seller-sidebar-foot">
        <Link href="/dashboard/account" onClick={onNavigate}><UserRound size={17} aria-hidden="true" /><span>Seller account</span></Link>
        <p>Physical products · WhatsApp handoff</p>
      </div>
    </div>
  );
}

function MobileDrawer({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("a, button");
    (first ?? closeRef.current)?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div className="seller-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="seller-drawer" role="dialog" aria-modal="true" aria-label="Seller navigation drawer" ref={panelRef}>
        <div className="seller-drawer-top">
          <span className="seller-brand">BEEVO<span>Seller workspace</span></span>
          <button ref={closeRef} type="button" className="seller-icon-button" onClick={onClose} aria-label="Close seller navigation"><X size={21} aria-hidden="true" /></button>
        </div>
        <SellerNavigation pathname={pathname} mobile onNavigate={onClose} />
      </div>
    </div>
  );
}

function sectionLabel(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  const segment = pathname.split("/")[2];
  const labels: Record<string, string> = { orders: "Orders", products: "Products", categories: "Products", discounts: "Products", store: "Store", analytics: "Insights", subscription: "Settings", account: "Settings" };
  return labels[segment] ?? "Seller workspace";
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDrawerOpen(false), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  function closeDrawer() {
    setDrawerOpen(false);
    window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }

  return (
    <div className={cn("seller-shell", collapsed && "seller-shell-collapsed")}>
      <aside className="seller-sidebar seller-sidebar-desktop" aria-label="Seller workspace sidebar">
        <div className="seller-sidebar-top">
          <Link href="/dashboard" className="seller-brand">BEEVO<span>Seller workspace</span></Link>
          <button type="button" className="seller-icon-button seller-collapse-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand seller sidebar" : "Collapse seller sidebar"} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
          </button>
        </div>
        <SellerNavigation pathname={pathname} collapsed={collapsed} />
      </aside>
      {drawerOpen ? <MobileDrawer pathname={pathname} onClose={closeDrawer} /> : null}
      <div className="seller-shell-body">
        <header className="seller-workspace-header">
          <div className="seller-header-leading">
            <button ref={menuButtonRef} type="button" className="seller-icon-button seller-menu-button" onClick={() => setDrawerOpen(true)} aria-label="Open seller navigation" aria-expanded={drawerOpen}><Menu size={21} aria-hidden="true" /></button>
            <div><span className="seller-header-kicker">BEEVO / {sectionLabel(pathname)}</span><strong>Seller workspace</strong></div>
          </div>
          <div className="seller-header-actions">
            <Link href="/dashboard/store/preview" className="seller-header-link"><ExternalLink size={15} aria-hidden="true" />Store preview</Link>
            <Link href="/dashboard/account" className="seller-header-account" aria-label="Open seller account"><UserRound size={18} aria-hidden="true" /><span>Account</span></Link>
          </div>
        </header>
        <div className="seller-shell-content" id="dashboard-content">{children}</div>
      </div>
    </div>
  );
}
