import type { Metadata } from "next";
import { BarChart3, Check, ClipboardList, Layers, MessageCircle, Package, Store, X } from "lucide-react";
import { StorefrontPreview } from "@/components/product-illustrations";
import { Breadcrumbs, ButtonLink, CtaBand, Eyebrow, PageIntro, SectionHeading } from "@/components/ui";
import { featureGroups } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Features for physical-product sellers",
  description:
    "Explore BEEVO features for branded stores, physical catalogues, variants and stock, WhatsApp order requests, order management, and basic insights.",
  path: "/features",
});

const icons = [Store, Package, Layers, MessageCircle, ClipboardList, BarChart3] as const;

export default function FeaturesPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Features" }]} />
      <PageIntro
        eyebrow="Features"
        title={<>Everything a seller needs to make the <span>next step clear.</span></>}
        description="BEEVO brings the store, physical catalogue, variants, order requests, and basic insights together—while keeping customer payment and fulfilment with you."
        image="/images/clothes.avif"
        imageAlt="Physical clothing arranged for an independent seller catalogue"
        imageWidth={1817}
        imageHeight={2272}
      >
        <div className="button-row">
          <ButtonLink href="/signup">Start selling</ButtonLink>
          <ButtonLink href="/how-it-works" variant="secondary">See how it works</ButtonLink>
        </div>
      </PageIntro>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="Organised by seller task" title="From a blank store to a useful catalogue." description="Each feature has a purpose. None of them requires you to hand your customer relationship or product payment to BEEVO." />
          <div className="feature-task-grid">
            {featureGroups.map((feature, index) => {
              const Icon = icons[index];
              return (
                <article className="feature-task" id={feature.id} key={feature.id}>
                  <span className="feature-icon"><Icon size={22} aria-hidden="true" /></span>
                  <h2>{feature.title}</h2>
                  <p>{feature.description}</p>
                  <ul>{feature.points.map((point) => <li key={point}>{point}</li>)}</ul>
                  <ButtonLink href={index === 3 ? "/how-it-works" : index === 5 ? "/pricing" : "/signup"} variant="ghost">
                    {index === 3 ? "See the handoff" : index === 5 ? "View plan details" : "Start with this feature"}
                  </ButtonLink>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading eyebrow="The important distinction" title="What happens—and what does not happen." description="A WhatsApp handoff is a conversation, not a payment gateway, delivery confirmation, or courier integration." />
          <div className="boundary-grid">
            <article className="boundary-card">
              <h3><Check size={20} aria-hidden="true" /> What happens</h3>
              <ul>
                <li>A customer reviews your physical-product catalogue.</li>
                <li>The customer selects options and sends an order request.</li>
                <li>The request is handed off to you through WhatsApp.</li>
                <li>You confirm the item, price, payment, and delivery directly.</li>
              </ul>
            </article>
            <article className="boundary-card">
              <h3><X size={20} aria-hidden="true" /> What does not happen</h3>
              <ul>
                <li>BEEVO does not collect your customer’s product payment.</li>
                <li>A handoff does not confirm delivery or dispatch.</li>
                <li>BEEVO does not provide courier tracking or shipping integrations.</li>
                <li>BEEVO does not turn your independent store into a marketplace.</li>
              </ul>
            </article>
          </div>
          <div className="warning-panel" style={{ marginTop: 24 }}>
            <h3>Razorpay has a separate role</h3>
            <p>Razorpay is reserved exclusively for BEEVO subscription payments in the secure checkout flow. It is not used to collect your customers’ product payments.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container two-column">
          <div className="editorial-copy">
            <Eyebrow>Keep control</Eyebrow>
            <h2>Your catalogue. Your brand. Your customer conversation.</h2>
            <p>Sellers control the product information and brand details they publish. BEEVO provides the store-building tools and clear boundaries around the order-request handoff.</p>
            <p>That means you can make the catalogue useful without pretending the platform is your fulfilment partner or payment processor.</p>
            <div className="info-panel feature-editorial-panel">
              <h3>Ready to put the features to work?</h3>
              <p>Create your account, set up one store, and choose a fixed paid term when you are ready to activate.</p>
              <div className="button-row"><ButtonLink href="/signup">Start selling</ButtonLink><ButtonLink href="/pricing" variant="secondary">View pricing</ButtonLink></div>
            </div>
          </div>
          <StorefrontPreview />
        </div>
      </section>

      <CtaBand />
    </>
  );
}
