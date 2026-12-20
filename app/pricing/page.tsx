import type { Metadata } from "next";
import { Check, CircleCheck, CreditCard, RefreshCw, X } from "lucide-react";
import { FaqList } from "@/components/faq-list";
import { PricingCards } from "@/components/pricing-cards";
import { Breadcrumbs, ButtonLink, CtaBand, Eyebrow, PageIntro, SectionHeading } from "@/components/ui";
import type { FaqGroup } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { formatPrice, planFeatures, plans } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Pricing — fixed BEEVO subscription terms",
  description:
    "Choose BEEVO pricing: ₹299 for 1 month, ₹799 for 3 months, or ₹2,499 for 12 months. Same features, one-time payment, manual renewal, no free trial.",
  path: "/pricing",
});

const pricingFaqGroups: FaqGroup[] = [
  {
    id: "pricing-payments",
    title: "Payment and plan questions",
    items: [
      {
        id: "pricing-one-time",
        question: "Is the price a one-time payment or a recurring charge?",
        answer: "Each listed price is a fixed one-time payment for the selected term. There is no free plan or free trial. Renewal is a separate manual choice; BEEVO does not promise automatic recurring billing for these terms.",
        link: { href: "/refund-policy", label: "Read refund and cancellation information" },
      },
      {
        id: "pricing-razorpay",
        question: "How does Razorpay fit into BEEVO pricing?",
        answer: "Razorpay is reserved exclusively for BEEVO subscription payments in the secure checkout flow. It is not a gateway for your customers’ product orders. The final amount and term must come from BEEVO’s server-owned plan configuration, never from a browser-supplied price.",
      },
      {
        id: "pricing-features",
        question: "Do the plans have different features?",
        answer: "No. Every term includes the same product features: one independent store, physical catalogue, variants and stock details, WhatsApp order-request handoff, order request management, basic insights, and seller-controlled brand details.",
        link: { href: "/features", label: "Explore the features" },
      },
      {
        id: "pricing-expiry",
        question: "What happens when a term expires?",
        answer: "The fixed term lasts for the duration you purchased. The account flow must show the applicable activation and expiry information. Renewal is manual, so contact support if you are unsure about your current term rather than assuming it will continue automatically.",
      },
      {
        id: "pricing-product-payment",
        question: "Does the subscription include customer checkout?",
        answer: "No. BEEVO provides an order-request handoff through WhatsApp, not a customer payment checkout. You arrange product payment directly with your customer. Product refunds and fulfilment are also handled between you and the customer.",
        link: { href: "/how-it-works", label: "See the payment boundary" },
      },
    ],
  },
];

export default function PricingPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Pricing" }]} />
      <PageIntro
        eyebrow="Pricing"
        title={<>Choose your term. <span>Keep the features the same.</span></>}
        description="Three fixed one-time subscription terms for your independent BEEVO store. No free plan, no free trial, and no automatic renewal promise."
        image="/images/about-studio.avif"
        imageAlt="An Indian artisan shaping physical handmade goods in a studio"
        imageWidth={2336}
        imageHeight={1752}
      >
        <ul className="pricing-facts">
          <li><CircleCheck size={17} aria-hidden="true" /> Same product features with every term</li>
          <li><CircleCheck size={17} aria-hidden="true" /> One-time payment for BEEVO’s subscription</li>
          <li><CircleCheck size={17} aria-hidden="true" /> Manual renewal and clear expiry information</li>
        </ul>
      </PageIntro>

      <section className="section section-canvas">
        <div className="container">
          <PricingCards />
          <p className="pricing-note">Choose a term to continue to signup. Account creation and store eligibility come first; no payment is verified or completed by this marketing page.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="Compare at a glance" title="The price changes. The product feature set does not." />
<div className="pricing-table-wrap" role="region" aria-label="Subscription terms comparison" tabIndex={0}>
              <table className="pricing-table">
              <caption className="sr-only">BEEVO fixed subscription terms and entitlements</caption>
              <thead><tr><th scope="col">Fixed term</th><th scope="col">One-time amount</th><th scope="col">Product features</th><th scope="col">Renewal</th></tr></thead>
              <tbody>
                {plans.map((plan) => (
                  <tr key={plan.id}>
                    <th scope="row">{plan.term}</th>
                    <td data-label="One-time amount">{formatPrice(plan.price)}</td>
                    <td data-label="Product features">Same full feature set</td>
                    <td data-label="Renewal">Manual</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pricing-detail-grid" style={{ marginTop: 28 }}>
            <article className="pricing-detail">
              <h3><Check size={20} aria-hidden="true" /> Included with every term</h3>
              <ul className="check-list">{planFeatures.map((feature) => <li key={feature}><Check size={16} aria-hidden="true" />{feature}</li>)}</ul>
            </article>
            <article className="pricing-detail">
              <h3><X size={20} aria-hidden="true" /> Not included</h3>
              <ul className="check-list">
                <li><X size={16} aria-hidden="true" /> Customer product payment collection</li>
                <li><X size={16} aria-hidden="true" /> Courier tracking or shipping integrations</li>
                <li><X size={16} aria-hidden="true" /> Tax or GST automation</li>
                <li><X size={16} aria-hidden="true" /> Digital products, downloads, or services</li>
                <li><X size={16} aria-hidden="true" /> A free plan, free trial, or automatic renewal</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container two-column">
          <div className="editorial-copy">
            <Eyebrow>Renewal and expiry</Eyebrow>
            <h2>Your term is fixed. Your next choice is yours.</h2>
            <p>A one-month, three-month, or twelve-month term lasts for the selected duration. The account flow should show the relevant activation and expiry details.</p>
            <p>Renewal is manual. If you are unsure whether your term is active or about to expire, contact support with your account email rather than relying on an assumption.</p>
            <ButtonLink href="/refund-policy" variant="secondary">Read refund and cancellation policy</ButtonLink>
          </div>
          <div className="info-panel">
            <h3><CreditCard size={21} aria-hidden="true" /> Subscription checkout</h3>
            <p>Plan CTAs continue to signup first. Account creation and store eligibility must be completed before the secure Razorpay subscription checkout; this marketing page does not initiate or verify a payment.</p>
            <p>The server owns the final amount and term. This page never asks a browser to supply a price or claim a verified payment.</p>
            <div className="button-row"><ButtonLink href="/signup">Continue to signup</ButtonLink></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container faq-page-layout">
          <aside className="faq-side-note">
            <RefreshCw size={23} aria-hidden="true" />
            <h2>Need help with a term or payment?</h2>
            <p>Use the contact page with your account email and transaction reference. Please do not send full card details.</p>
            <ButtonLink href="/contact" variant="lime">Contact support</ButtonLink>
          </aside>
          <FaqList groups={pricingFaqGroups} expandAll />
        </div>
      </section>

      <CtaBand title="Choose the term that fits your store plan." description="Start with your account. All three terms include the same BEEVO product features." />
    </>
  );
}
