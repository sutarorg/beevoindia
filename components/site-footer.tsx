import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { Logo } from "./logo";
import { footerGroups, SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo inverse />
          <p>Your own store for physical products, with order requests that continue on WhatsApp.</p>
          <a className="footer-email" href={`mailto:${SITE.supportEmail}`}>
            <Mail size={17} aria-hidden="true" /> {SITE.supportEmail}
          </a>
        </div>
        {footerGroups.map((group) => (
          <div className="footer-column" key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="footer-column footer-get-started">
          <h2>Start here</h2>
          <p>Create your account, choose a fixed term, and set up one store.</p>
          <Link href="/signup" className="button button-lime button-small">
            Start selling <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="container footer-support">
        <p>Questions, feedback, or help getting started?</p>
        <div className="footer-support-row">
          <Link href="/contact" className="footer-support-link">NEED SUPPORT</Link>
          <div className="footer-support-actions">
            <Link href="/contact" className="button button-lime button-small">Contact BEEVO <ArrowUpRight size={16} aria-hidden="true" /></Link>
            <Link href="/contact" className="footer-support-arrow" aria-label="Contact BEEVO">
              <ArrowUpRight size={28} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>© 2026 BEEVO. Built for physical-product sellers in India.</p>
        <p>Independent stores. Clear handoffs. No hidden order payments.</p>
      </div>
    </footer>
  );
}
