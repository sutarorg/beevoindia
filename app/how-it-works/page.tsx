import type { Metadata } from "next";
import { Check, CreditCard, Link2, Mail, MessageCircle, Package, ShieldCheck, Store, UserRound } from "lucide-react";
import { OrderRequestPreview, StorefrontPreview } from "@/components/product-illustrations";
import { Breadcrumbs, ButtonLink, CtaBand, PageIntro, SectionHeading } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "How BEEVO works — from signup to WhatsApp order requests",
  description:
    "Follow BEEVO onboarding from account creation and email verification to a fixed plan, physical products, publishing eligibility, and WhatsApp order requests.",
  path: "/how-it-works",
});

const steps = [
  { number: "01", title: "Create your account", body: "Start at /signup and follow the account creation steps in the secure application flow. Enter only the details needed to identify your seller account." },
  { number: "02", title: "Verify your email", body: "Complete the email verification step before onboarding continues. This marketing page does not send or fake a verification email." },
  { number: "03", title: "Set up your store", body: "Add your seller-facing brand details and create one independent store for your physical products." },
  { number: "04", title: "Choose a fixed paid term", body: "Select ₹299 for 1 month, ₹799 for 3 months, or ₹2,499 for 12 months. Razorpay handles only the BEEVO subscription payment in the secure checkout flow; the final amount and term come from server-owned configuration." },
  { number: "05", title: "Add your first physical product", body: "Add a clear photograph, accurate description, price, and any size or colour variants with stock details. Physical products only." },
  { number: "06", title: "Check publishing eligibility", body: "Complete the account, verification, plan, and store requirements. The store link is shared only when the application says it is eligible." },
  { number: "07", title: "Share your independent store URL", body: "Send the link through the channels you already use, including Instagram and WhatsApp, following each platform’s rules." },
  { number: "08", title: "Receive and handle order requests", body: "A customer request continues to you on WhatsApp. Confirm the exact item, variant, price, product payment, delivery, and fulfilment directly with the customer." },
] as const;

const stepIcons = [UserRound, Mail, Store, CreditCard, Package, ShieldCheck, Link2, MessageCircle] as const;

export default function HowItWorksPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "How it works" }]} />
      <PageIntro
        eyebrow="How it works"
        title={<>From your first product to a <span>WhatsApp order request.</span></>}
        description="BEEVO gives you one independent store and a clear handoff. The account, plan, and store steps happen in the secure application flow—not on this marketing page."
        image="/images/hero-seller.avif"
        imageAlt="An independent seller arranging physical clothing beside a phone"
        imageWidth={1817}
        imageHeight={2272}
      >
        <div className="button-row"><ButtonLink href="/signup">Start selling</ButtonLink><ButtonLink href="/pricing" variant="secondary">View fixed terms</ButtonLink></div>
      </PageIntro>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="The numbered journey" title="Eight steps, with the responsibilities kept visible." description="Follow the sequence in the application. A plan CTA continues through account and store eligibility; it does not bypass account creation." />
          <ol className="journey-detail-list">
            {steps.map((step, index) => {
              const Icon = stepIcons[index];
              return (
                <li className="journey-detail" key={step.number}>
                  <div className="journey-card-top">
                    <span className="journey-number">{step.number}</span>
                    <span className="journey-step-icon"><Icon size={21} aria-hidden="true" /></span>
                  </div>
                  <div><h2>{step.title}</h2><p>{step.body}</p></div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading eyebrow="Two different payments" title="A subscription is not a customer order payment." description="Keeping these transactions separate makes the customer journey easier to understand and avoids hidden charges." />
          <div className="payment-split">
            <article className="payment-side payment-side-beevo">
              <Store size={25} aria-hidden="true" />
              <h2>You pay BEEVO for the store subscription</h2>
              <p>Choose one fixed term: ₹299 / 1 month, ₹799 / 3 months, or ₹2,499 / 12 months. There is no free plan or trial. Renewal is manual.</p>
              <ul className="check-list">
                <li><Check size={16} aria-hidden="true" /> Razorpay handles the BEEVO subscription payment during checkout integration.</li>
                <li><Check size={16} aria-hidden="true" /> The final amount and term come from server-owned plan configuration.</li>
                <li><Check size={16} aria-hidden="true" /> The same product features are included with every term.</li>
              </ul>
            </article>
            <article className="payment-side payment-side-seller">
              <MessageCircle size={25} aria-hidden="true" />
              <h2>You arrange product payment with your customer</h2>
              <p>A customer sends an order request and continues on WhatsApp. You confirm the physical item and agree on the product payment directly.</p>
              <ul className="check-list">
                <li><Check size={16} aria-hidden="true" /> BEEVO does not collect seller-customer order payments.</li>
                <li><Check size={16} aria-hidden="true" /> A WhatsApp handoff is not proof of payment or delivery.</li>
                <li><Check size={16} aria-hidden="true" /> You handle fulfilment and any product refund directly.</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="section section-dark secondary-showcase">
        <div className="container">
          <SectionHeading inverse eyebrow="Illustrative product views" title="See where the catalogue and the conversation fit." description="These panels are examples of the product concept, not live stores, real orders, or payment screens." />
          <div className="demo-grid showcase-previews"><StorefrontPreview /><OrderRequestPreview /></div>
          <div className="info-panel info-panel-dark" style={{ marginTop: 28 }}>
            <h3><Package size={20} aria-hidden="true" /> A useful first launch</h3>
            <p>Start with a small, coherent set of physical products. Check the photographs, variant details, prices, and stock before sharing your store link. You can improve the catalogue as you learn what customers ask about.</p>
          </div>
          <div className="button-row" style={{ marginTop: 28 }}><ButtonLink href="/signup"><ShieldCheck size={17} aria-hidden="true" /> Start selling</ButtonLink><ButtonLink href="/features" variant="secondary">Explore features</ButtonLink></div>
        </div>
      </section>

      <CtaBand title="Ready to make your first store request clearer?" description="Create your account, set up one store, and choose the fixed term that fits your launch." />
    </>
  );
}
