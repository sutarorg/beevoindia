import type { Metadata } from "next";
import Image from "next/image";
import { Check, CircleCheck, MessageCircle, Package, Store, X } from "lucide-react";
import { Breadcrumbs, ButtonLink, CtaBand, Eyebrow, JsonLd, PageIntro, SectionHeading } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "About BEEVO — independent stores for physical products",
  description:
    "Learn why BEEVO helps Indian physical-product sellers build one independent online store with WhatsApp order requests and clear boundaries.",
  path: "/about",
  image: { url: "/images/about-studio.avif", width: 2336, height: 1752, alt: "An Indian artisan making physical handmade goods in a studio" },
});

export default function AboutPage() {
  const breadcrumbs = [{ label: "Home", href: "/" }, { label: "About" }];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: "About BEEVO", item: `${SITE.url}/about` },
    ],
  };

  return (
    <>
      <JsonLd value={jsonLd} />
      <Breadcrumbs items={breadcrumbs} />
      <PageIntro
        eyebrow="About BEEVO"
        title={<>Technology should make selling <span>simpler, not more complicated.</span></>}
        description="BEEVO is built around a straightforward idea: independent sellers should have a clear place for their physical products and a direct way to continue each order conversation."
        image="/images/about-studio.avif"
        imageAlt="An Indian artisan shaping physical handmade goods in a studio"
        imageWidth={2336}
        imageHeight={1752}
      >
        <div className="button-row"><ButtonLink href="/signup">Start selling <CircleCheck size={17} aria-hidden="true" /></ButtonLink></div>
      </PageIntro>

      <section className="section">
        <div className="container two-column">
          <div className="editorial-image">
            <div className="image-frame image-frame-landscape">
              <Image src="/images/about-studio.avif" alt="An Indian artisan shaping a physical ceramic piece at a studio table" width={2336} height={1752} sizes="(max-width: 767px) 100vw, 50vw" />
            </div>
            <div className="editorial-float-card"><span><Store size={19} aria-hidden="true" /></span><div><strong>One independent store</strong><small>Your brand, your link</small></div></div>
            <div className="image-caption"><span>Original illustrative photography · physical goods, not a customer story</span></div>
          </div>
          <div className="editorial-copy">
            <Eyebrow>Our purpose</Eyebrow>
            <h2>A store of your own, with the conversation still yours.</h2>
            <p>Many Indian sellers already know their products, their customers, and the details that matter. BEEVO gives that knowledge a simple digital home without taking over the relationship.</p>
            <p>Each seller gets one independent store for physical products. A customer can review the catalogue and send an order request, then continue on WhatsApp with the seller to confirm the sale.</p>
            <ul className="check-list">
              <li><Check size={17} aria-hidden="true" /> Independent store and seller-controlled brand details</li>
              <li><Check size={17} aria-hidden="true" /> Physical products, variants, and stock information</li>
              <li><Check size={17} aria-hidden="true" /> WhatsApp handoff instead of a BEEVO customer checkout</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading eyebrow="Who it is for" title="Built for the people behind the products." description="BEEVO is designed for the practical work of running a small physical-product business, not for a marketplace or a large enterprise catalogue." />
          <div className="value-grid">
            <article className="value-card"><Store size={23} aria-hidden="true" /><h3>Independent sellers and creators</h3><p>People who want a dedicated store link and a clear way to receive requests without losing their own brand or customer relationship.</p></article>
            <article className="value-card"><Package size={23} aria-hidden="true" /><h3>Small physical-goods businesses</h3><p>Clothing, jewellery, handmade goods, accessories, bundles, and other physical products that need clear catalogue and stock details.</p></article>
            <article className="value-card"><MessageCircle size={23} aria-hidden="true" /><h3>WhatsApp-first order workflows</h3><p>Sellers who already use direct conversations and want the store to support the request rather than replace the conversation.</p></article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="Our product philosophy" title="Clear about what BEEVO does—and what it deliberately does not do." />
          <div className="boundary-grid">
            <article className="boundary-card">
              <h3><CircleCheck size={20} aria-hidden="true" /> What BEEVO does</h3>
              <ul>
                <li>Provides an independent online store for one seller.</li>
                <li>Supports physical-product catalogues, variants, and stock details.</li>
                <li>Hands customer order requests to the seller through WhatsApp.</li>
                <li>Offers basic store insights and seller-controlled store details.</li>
                <li>Provides fixed subscription terms for access to the store builder.</li>
              </ul>
            </article>
            <article className="boundary-card">
              <h3><X size={20} aria-hidden="true" /> What BEEVO does not do</h3>
              <ul>
                <li>Does not operate as a marketplace for multiple sellers.</li>
                <li>Does not sell digital products, downloads, or services.</li>
                <li>Does not collect seller-customer product payments.</li>
                <li>Does not provide courier tracking, tax automation, or unverified inventory integrations.</li>
                <li>Does not promise automatic renewal, sales, or customer acquisition.</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="section section-dark">
        <div className="container two-column">
          <div className="editorial-copy">
            <Eyebrow inverse>Why the boundaries matter</Eyebrow>
            <h2>Trust comes from knowing who does what.</h2>
            <p>You remain responsible for your products, customer communication, payment arrangement, and fulfilment. BEEVO provides the store-building layer and handles its own subscription separately.</p>
            <p>That clarity is better than a complicated checkout that hides important responsibilities.</p>
            <ButtonLink href="/features" variant="lime">Explore the features <CircleCheck size={17} aria-hidden="true" /></ButtonLink>
          </div>
          <div className="info-panel info-panel-dark">
            <h3>The simple BEEVO promise</h3>
            <p>One seller. One independent store. Physical products only. Order requests continue through WhatsApp, and BEEVO subscription payments are separate from your customers’ payments.</p>
            <ul className="check-list">
              <li><Check size={16} aria-hidden="true" />One independent store per seller</li>
              <li><Check size={16} aria-hidden="true" />Physical products only</li>
              <li><Check size={16} aria-hidden="true" />WhatsApp order-request handoff</li>
              <li><Check size={16} aria-hidden="true" />Separate BEEVO subscription payment</li>
            </ul>
          </div>
        </div>
      </section>

      <CtaBand title="Build a store that feels like your business." description="Create your account, add your physical catalogue, and choose the fixed term that works for you." />
    </>
  );
}
