import Link from "next/link";
import { ArrowUpRight, Mail, ShieldCheck, Store } from "lucide-react";
import { ButtonLink } from "./ui";
import { SITE } from "@/lib/site";

export function AccountAccess({ mode }: { mode: "signup" | "login" }) {
  const isSignup = mode === "signup";
  return (
    <section className="account-hero">
      <div className="container account-layout account-hero-layout">
        <div className="editorial-copy account-hero-copy">
          <p className="eyebrow eyebrow-inverse">{isSignup ? "Start selling" : "Account access"}</p>
          <h1>{isSignup ? "Your next store starts with an account." : "Sign in to your BEEVO account."}</h1>
          <p>{isSignup
            ? "The Start selling journey begins with account creation, email verification, one independent store, and a fixed paid term. Account and payment steps belong in the secure application flow."
            : "This public marketing website does not provide account sign-in or collect passwords. Contact BEEVO for help accessing your account securely."}</p>
          <div className="button-row">
            <ButtonLink href="/contact">Contact account support <ArrowUpRight size={17} aria-hidden="true" /></ButtonLink>
            <ButtonLink href={isSignup ? "/pricing" : "/"} variant="secondary">{isSignup ? "View fixed terms" : "Back to home"}</ButtonLink>
          </div>
          <div className="account-hero-notes"><span><Store size={15} aria-hidden="true" />One independent store</span><span><ShieldCheck size={15} aria-hidden="true" />Physical products only</span></div>
        </div>
        <div className="account-card">
          <span className="feature-icon">{isSignup ? <ShieldCheck size={22} aria-hidden="true" /> : <Store size={22} aria-hidden="true" />}</span>
          <h2>{isSignup ? "What happens next" : "Need help accessing your account?"}</h2>
          {isSignup ? (
            <ol className="account-steps">
              <li>Create and verify your account in the secure application flow.</li>
              <li>Set up one independent store for your physical products.</li>
              <li>Choose a fixed term and complete account/store eligibility.</li>
              <li>Add products and share your store URL when publishing is eligible.</li>
            </ol>
          ) : (
            <p>If you are having trouble signing in, contact BEEVO with the email address associated with your account. Do not send your password or verification code.</p>
          )}
          <div className="account-note">
            <p>{isSignup
              ? "Account creation and payment are not available on this public frontend page. Contact BEEVO to continue the secure account setup; no account or payment success is claimed here."
              : "This page does not accept credentials. Contact BEEVO using the email address associated with your account for help with access."}</p>
          </div>
          <div className="button-row" style={{ marginTop: 24 }}>
            <ButtonLink href="/contact" variant="primary">Continue with support <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink>
            <a href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent(isSignup ? "BEEVO account setup" : "BEEVO account access")}`} className="text-link"><Mail size={16} aria-hidden="true" /> Email support</a>
          </div>
          <p style={{ marginTop: 22, marginBottom: 0, fontSize: "var(--text-xs)" }}>Read the <Link href="/terms" className="text-link">terms</Link> and <Link href="/privacy" className="text-link">privacy policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}
