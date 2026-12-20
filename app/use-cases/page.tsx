import type { Metadata } from "next";
import Image from "next/image";
import { Check, Package } from "lucide-react";
import { Breadcrumbs, ButtonLink, CtaBand, PageIntro, SectionHeading, TextLink } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { useCases } from "@/lib/use-cases";

export const metadata: Metadata = pageMetadata({
  title: "Use cases for physical-product sellers",
  description:
    "Explore BEEVO use cases for clothing, jewellery, Instagram sellers, and small physical-goods businesses with independent stores and WhatsApp order requests.",
  path: "/use-cases",
});

export default function UseCasesPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Use cases" }]} />
      <PageIntro
        eyebrow="Use cases"
        title={<>One independent store for the <span>physical products you know best.</span></>}
        description="Find a practical starting point for your catalogue, then make the product details and WhatsApp order handoff work for your business."
        image="/images/small-business.avif"
        imageAlt="An independent seller preparing physical products for a catalogue"
        imageWidth={2336}
        imageHeight={1752}
      >
        <div className="button-row"><ButtonLink href="/signup">Start selling</ButtonLink><ButtonLink href="/features" variant="secondary">Explore features</ButtonLink></div>
      </PageIntro>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="Choose your starting point" title="Different catalogues. The same clear boundaries." description="Every use case is for physical products only. BEEVO does not provide a marketplace, digital downloads, service booking, or customer payment collection." />
          <div className="use-case-grid">
            {useCases.map((useCase) => (
              <article className="use-case-card" key={useCase.slug}>
                <div className="use-case-card-image">
                  <Image src={useCase.image} alt={useCase.imageAlt} width={useCase.imageWidth} height={useCase.imageHeight} sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 25vw" />
                  <span className="use-case-card-tag">{useCase.eyebrow}</span>
                </div>
                <div className="use-case-card-body">
                  <p className="eyebrow">{useCase.eyebrow}</p>
                  <h2>{useCase.name}</h2>
                  <p>{useCase.description}</p>
                  <TextLink href={`/use-cases/${useCase.slug}`}>Explore {useCase.shortName.toLowerCase()}</TextLink>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container two-column">
          <div className="editorial-copy">
            <Package size={28} aria-hidden="true" />
            <h2>Handmade goods, accessories, bundles, and more.</h2>
            <p>If your catalogue is physical, the same independent-store model can help. Start with a focused set of products and make the details useful to your customers.</p>
            <ul className="check-list">
              <li><Check size={17} aria-hidden="true" /> Physical products only</li>
              <li><Check size={17} aria-hidden="true" /> Variants and stock details where relevant</li>
              <li><Check size={17} aria-hidden="true" /> Order requests continued on WhatsApp</li>
            </ul>
            <TextLink href="/use-cases/small-business">See the small-business use case</TextLink>
          </div>
          <div className="use-case-collage" aria-label="Illustrative physical-product catalogues">
            {useCases.slice(0, 3).map((useCase, index) => (
              <div className={`use-case-collage-item use-case-collage-item-${index + 1}`} key={useCase.slug}>
                <Image src={useCase.image} alt={useCase.imageAlt} width={useCase.imageWidth} height={useCase.imageHeight} sizes="(max-width: 767px) 70vw, 35vw" />
                <span>{useCase.shortName}</span>
              </div>
            ))}
            <div className="use-case-collage-note"><Package size={18} aria-hidden="true" /><strong>Physical products only</strong><span>One clear catalogue</span></div>
          </div>
        </div>
      </section>

      <CtaBand title="Find your physical-product starting point." description="Create your account, choose a use case, and build one independent store with BEEVO." />
    </>
  );
}
