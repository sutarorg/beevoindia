import Link from "next/link";
import { ArrowUpRight, Check, MessageCircle, ShieldCheck, Store } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

export type AuthVariant = "signup" | "login" | "recovery" | "verification" | "onboarding";

const editorial: Record<AuthVariant, { kicker: string; title: string; description: string; points: string[] }> = {
  signup: {
    kicker: "YOUR SELLER ACCOUNT",
    title: "One account. One independent store.",
    description: "Create your seller account, verify your email, and set up a home for your physical products.",
    points: ["No store details needed on signup", "Paid terms start at ₹299", "Physical products only"],
  },
  login: {
    kicker: "WELCOME BACK",
    title: "Pick up where you left off.",
    description: "Your seller account resolver will take you to verification, onboarding, renewal, or your dashboard.",
    points: ["Secure account access", "Your draft stays recoverable", "No duplicate store flow"],
  },
  recovery: {
    kicker: "ACCOUNT RECOVERY",
    title: "A secure way back in.",
    description: "Use the latest recovery link and choose a new password. BEEVO will never ask for your old password here.",
    points: ["No account-existence clues", "No reset tokens in page copy", "A clear path back to login"],
  },
  verification: {
    kicker: "ONE QUICK CHECK",
    title: "Verify before you build.",
    description: "Email verification keeps seller onboarding and protected account access in the right hands.",
    points: ["Check spam and promotions", "Resend without guessing", "Continue only after confirmation"],
  },
  onboarding: {
    kicker: "FIVE FOCUSED STEPS",
    title: "A clear path to your store.",
    description: "Business, store, contact, an optional starter product, and your fixed subscription term.",
    points: ["Back without losing entries", "Resume a saved browser draft", "Plan selection is not payment"],
  },
};

export function AuthShell({
  children,
  variant,
  eyebrow,
  title,
  description,
  wide = false,
}: {
  children: ReactNode;
  variant: AuthVariant;
  eyebrow: string;
  title: string;
  description: ReactNode;
  wide?: boolean;
}) {
  const copy = editorial[variant];
  return (
    <section className={cn("auth-shell", wide && "auth-shell-wide")}>
      <div className="auth-shell-top container">
        <Logo />
        <Link href="/" className="auth-back-home">Back to BEEVO <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
      <div className="auth-shell-grid container">
        <aside className="auth-editorial" aria-label="About the BEEVO seller account">
          <div className="auth-editorial-inner">
            <p className="auth-editorial-kicker">{copy.kicker}</p>
            <h2>{copy.title}</h2>
            <p className="auth-editorial-description">{copy.description}</p>
            <div className="auth-editorial-preview" aria-label="Illustrative BEEVO seller setup preview">
              <div className="auth-preview-top"><span>Your independent store</span><span>Draft</span></div>
              <div className="auth-preview-main">
                <span className="auth-preview-icon"><Store size={21} aria-hidden="true" /></span>
                <div><strong>Physical products, one place</strong><span>Store · catalogue · WhatsApp</span></div>
              </div>
              <div className="auth-preview-lines" aria-hidden="true"><span /><span /></div>
              <p>Illustrative preview</p>
            </div>
            <ul className="auth-editorial-points">
              {copy.points.map((point) => <li key={point}><Check size={15} aria-hidden="true" />{point}</li>)}
            </ul>
            <div className="auth-editorial-trust"><ShieldCheck size={18} aria-hidden="true" /><span>Your account and subscription boundaries stay clear.</span></div>
          </div>
        </aside>
        <div className="auth-form-column">
          <div className="auth-form-card">
            <div className="auth-form-heading">
              <p className="auth-form-eyebrow">{eyebrow}</p>
              <h1>{title}</h1>
              <div className="auth-form-description">{description}</div>
            </div>
            {children}
          </div>
          <p className="auth-form-footnote"><MessageCircle size={15} aria-hidden="true" /> Need help? <Link href="/contact">Contact BEEVO support</Link></p>
        </div>
      </div>
      <footer className="auth-legal container">
        <p>© 2026 BEEVO · Seller accounts and physical-product stores</p>
        <nav aria-label="Legal and account links">
          <Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/refund-policy">Refund policy</Link><Link href="/acceptable-use">Acceptable use</Link>
        </nav>
      </footer>
    </section>
  );
}
