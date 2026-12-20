import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { Breadcrumbs, PageIntro } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Contact BEEVO support",
  description:
    "Contact BEEVO about your account, physical-product store, fixed subscription, WhatsApp order requests, or privacy. Use the validated contact form or email the support team.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
      <PageIntro
        eyebrow="Contact BEEVO"
        title={<>Tell us what you’re <span>trying to figure out.</span></>}
        description="Send a specific question about your account, store, fixed plan, WhatsApp order handoff, or privacy. Include the store URL if it helps us understand the issue."
        image="/images/hero-seller.avif"
        imageAlt="An independent seller arranging physical clothing beside a phone"
        imageWidth={1817}
        imageHeight={2272}
      />
      <section className="section section-canvas">
        <div className="container contact-layout">
          <aside className="contact-aside">
            <div className="contact-card">
              <Mail size={23} aria-hidden="true" />
              <h2>Email is a direct option.</h2>
              <p>Write to <a href={`mailto:${SITE.supportEmail}`} className="text-link">{SITE.supportEmail}</a>. Please do not include passwords, full payment-card details, or unnecessary customer information.</p>
            </div>
            <div className="contact-card">
              <MessageCircle size={23} aria-hidden="true" />
              <h2>Helpful details to include</h2>
              <ul className="check-list">
                <li><ShieldCheck size={16} aria-hidden="true" /> Your account email, if you have one</li>
                <li><ShieldCheck size={16} aria-hidden="true" /> The store URL or product you are asking about</li>
                <li><ShieldCheck size={16} aria-hidden="true" /> A short description of what happened</li>
              </ul>
            </div>
            <div className="contact-card">
              <h2>Your information</h2>
              <p>The form is validated in your browser. A success message appears only after a real server confirms durable acceptance. Read our <Link href="/privacy" className="text-link">privacy policy</Link> for information-handling details.</p>
            </div>
          </aside>
          <div className="contact-form-card">
            <h2>Send a message</h2>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
