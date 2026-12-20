"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";
import { primaryNavigation } from "@/lib/site";
import { cn } from "@/lib/utils";

const resourceLinks = [
  { href: "/blog", label: "Seller guides" },
  { href: "/faq", label: "FAQs" },
  { href: "/about", label: "About BEEVO" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const resourcesRef = useRef<HTMLDivElement>(null);
  const resourcesButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (resourcesOpen) {
        setResourcesOpen(false);
        resourcesButtonRef.current?.focus();
      }
      if (open) {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (resourcesOpen && resourcesRef.current && !resourcesRef.current.contains(event.target as Node)) {
        setResourcesOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, resourcesOpen]);

  useEffect(() => {
    const element = resourcesRef.current;
    if (!element) return;
    function onFocusOut(event: FocusEvent) {
      if (resourcesOpen && !resourcesRef.current?.contains(event.relatedTarget as Node | null)) {
        setResourcesOpen(false);
      }
    }
    element.addEventListener("focusout", onFocusOut);
    return () => element.removeEventListener("focusout", onFocusOut);
  }, [resourcesOpen]);

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  function closeMobile() {
    setOpen(false);
    setResourcesOpen(false);
  }

  return (
    <header className="site-header site-header-dark">
      <div className="container header-inner">
        <Logo inverse />
        <nav className="desktop-nav" aria-label="Primary navigation">
          {primaryNavigation.map((item) =>
            item.href === "/blog" ? (
              <div className="nav-dropdown" key={item.href} ref={resourcesRef}>
                <button
                  ref={resourcesButtonRef}
                  type="button"
                  className={cn("nav-link", "nav-dropdown-toggle", isActive(item.href) && "nav-link-active")}
                  aria-expanded={resourcesOpen}
                  aria-controls="resources-dropdown"
                  onClick={() => setResourcesOpen((value) => !value)}
                >
                  {item.label} <ChevronDown size={14} aria-hidden="true" />
                </button>
                <div id="resources-dropdown" className="nav-dropdown-menu" hidden={!resourcesOpen}>
                  <ul>
                    {resourceLinks.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          onClick={() => setResourcesOpen(false)}
                          aria-current={link.href === "/blog" && pathname === "/blog" ? "page" : undefined}
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={cn("nav-link", isActive(item.href) && "nav-link-active")}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>
        <div className="header-actions">
          <Link href="/login" className="login-link">
            Log in
          </Link>
          <Link href="/signup" className="button button-primary button-small header-cta">
            Start selling <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <button
          ref={toggleRef}
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => {
            setResourcesOpen(false);
            setOpen((value) => !value);
          }}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </div>
      {open ? (
        <div id="mobile-navigation" className="mobile-navigation">
          <nav className="container mobile-nav-inner" aria-label="Mobile navigation">
            {primaryNavigation.map((item) => (
              <div key={item.href}>
                <Link
                  href={item.href}
                  className={cn("mobile-nav-link", isActive(item.href) && "nav-link-active")}
                  onClick={closeMobile}
                >
                  {item.label}
                </Link>
                {item.href === "/blog" ? (
                  <div className="mobile-nav-sublinks">
                    {resourceLinks.filter((link) => link.href === "/blog" || link.href === "/faq").map((link) => (
                      <Link href={link.href} className="mobile-nav-sublink" key={link.href} onClick={closeMobile}>
                        {link.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            <Link href="/about" className="mobile-nav-link" onClick={closeMobile}>
              About
            </Link>
            <Link href="/contact" className="mobile-nav-link" onClick={closeMobile}>
              Contact
            </Link>
            <div className="mobile-nav-actions">
              <Link href="/login" className="button button-secondary" onClick={closeMobile}>
                Log in
              </Link>
              <Link href="/signup" className="button button-primary" onClick={closeMobile}>
                Start selling <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
