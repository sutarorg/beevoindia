import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, CircleCheck, Layers, MessageCircle, Package, Store } from "lucide-react";
import { Breadcrumbs, ButtonLink, CtaBand, Eyebrow, SectionHeading, TextLink } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { getUseCase, useCases } from "@/lib/use-cases";

const featureIcons = [Store, Package, MessageCircle, Layers] as const;

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return useCases.map((useCase) => ({ slug: useCase.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const useCase = getUseCase(slug);
  if (!useCase) return pageMetadata({ title: "Use case not found", description: "This BEEVO use case is not available.", path: `/use-cases/${slug}` });
  return pageMetadata({
    title: `${useCase.name} — independent online store with WhatsApp orders`,
    description: useCase.description,
    path: `/use-cases/${useCase.slug}`,
    image: { url: useCase.image, width: useCase.imageWidth, height: useCase.imageHeight, alt: useCase.imageAlt },
  });
}

export default async function UseCaseDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const useCase = getUseCase(slug);
  if (!useCase) notFound();

  return (
    <>
      <div className="use-case-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Use cases", href: "/use-cases" }, { label: useCase.name }]} withinContainer />
          <div className="use-case-hero-grid">
            <div className="use-case-hero-copy">
              <Eyebrow inverse>{useCase.eyebrow}</Eyebrow>
              <h1>{useCase.heroTitle}</h1>
              <p>{useCase.heroDescription}</p>
              <div className="button-row"><ButtonLink href="/signup" variant="lime">Start selling <ArrowUpRight size={17} aria-hidden="true" /></ButtonLink><ButtonLink href="/how-it-works" variant="secondary">See how it works</ButtonLink></div>
            </div>
            <div className={`use-case-hero-image ${useCase.imageWidth > useCase.imageHeight ? "use-case-hero-image-landscape" : ""}`}>
              <Image src={useCase.image} alt={useCase.imageAlt} width={useCase.imageWidth} height={useCase.imageHeight} priority sizes="(max-width: 767px) 100vw, 45vw" />
              <span className="use-case-hero-preview-badge">Illustrative catalogue</span>
              <div className="use-case-hero-float use-case-hero-store"><span><Store size={18} aria-hidden="true" /></span><div><strong>Your independent store</strong><small>Catalogue · your own link</small></div></div>
              <div className="use-case-hero-float use-case-hero-whatsapp"><span><MessageCircle size={18} aria-hidden="true" /></span><div><strong>WhatsApp handoff</strong><small>Review · confirm · continue</small></div></div>
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="The seller’s problem" title="A clearer catalogue starts with fewer unknowns." description="These are common physical-product challenges, not customer testimonials or invented business results." />
          <div className="pain-grid">
            {useCase.painPoints.map((point) => <article className="pain-card" key={point.title}><span className="card-icon"><CircleCheck size={21} aria-hidden="true" /></span><h3>{point.title}</h3><p>{point.body}</p></article>)}
          </div>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <div className="editorial-copy catalogue-intro">
            <Eyebrow>Sample catalogue presentation</Eyebrow>
            <h2>{useCase.catalogueTitle}</h2>
            <p>{useCase.catalogueDescription}</p>
            <div className="image-caption"><Package size={16} aria-hidden="true" /> Illustrative products only · not real merchant listings</div>
          </div>
          <div className="catalogue-layout">
            <div className="catalogue-image-frame">
              <Image src={useCase.image} alt="" width={useCase.imageWidth} height={useCase.imageHeight} sizes="(max-width: 767px) 100vw, 45vw" />
              <span><Package size={15} aria-hidden="true" />Sample physical catalogue</span>
            </div>
            <div className="catalogue-preview">
              {useCase.catalogue.map((item, index) => (
                <article className="catalogue-item" key={item.name}>
                  <div><h3>{item.name}</h3><p>{item.detail}</p></div>
                  <span className="catalogue-variant">Variant {index + 1}</span>
                  <p className="catalogue-item-note">{item.note}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHeading eyebrow="The WhatsApp handoff" title={useCase.whatsappTitle} description={useCase.whatsappDescription} />
          <div className="whatsapp-flow">
            {useCase.whatsappSteps.map((step) => <article className="whatsapp-step" key={step.title}><h3>{step.title}</h3><p>{step.body}</p></article>)}
          </div>
          <div className="warning-panel" style={{ marginTop: 24 }}><h3>Product payment stays with you</h3><p>BEEVO does not collect your customer’s product payment. A WhatsApp handoff is not delivery confirmation or proof of payment.</p></div>
        </div>
      </section>

      <section className="section section-canvas">
        <div className="container">
          <SectionHeading eyebrow="Relevant product features" title={useCase.featuresTitle} />
          <div className="feature-task-grid use-case-feature-grid">
            {useCase.features.map((feature, index) => {
              const Icon = featureIcons[index];
              return <article className="feature-task" key={feature.title}><span className="feature-icon"><Icon size={21} aria-hidden="true" /></span><h2>{feature.title}</h2><p>{feature.body}</p></article>;
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container two-column">
          <div className="editorial-copy">
            <Eyebrow>Getting started</Eyebrow>
            <h2>{useCase.gettingStartedTitle}</h2>
            <p>Use this as a practical launch checklist. The account, verification, plan, and publishing steps happen in the secure application flow.</p>
            <ButtonLink href="/signup">Start selling <ArrowUpRight size={17} aria-hidden="true" /></ButtonLink>
          </div>
          <ol className="account-steps">
            {useCase.gettingStarted.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </div>
      </section>

      <section className="section section-cream">
        <div className="container">
          <SectionHeading eyebrow="Questions to ask before you launch" title="A few practical answers." />
          <div className="use-case-faq-grid">
            {useCase.faqs.map((faq) => <article className="use-case-faq" key={faq.question}><h3>{faq.question}</h3><p>{faq.answer}</p></article>)}
          </div>
          <div className="button-row" style={{ marginTop: 28 }}><TextLink href="/faq">Read the complete FAQ</TextLink><TextLink href="/contact">Ask a specific question <MessageCircle size={15} aria-hidden="true" /></TextLink></div>
        </div>
      </section>

      <section className="section-sm">
        <div className="container">
          <p className="eyebrow">Keep exploring</p>
          <div className="button-row">
            {useCases.filter((item) => item.slug !== useCase.slug).map((item) => <ButtonLink key={item.slug} href={`/use-cases/${item.slug}`} variant="ghost">{item.shortName}</ButtonLink>)}
          </div>
        </div>
      </section>

      <CtaBand title={`Bring your ${useCase.shortName.toLowerCase()} catalogue into one clear store.`} description="Create your account, add physical products, and choose a fixed term when you are ready." />
    </>
  );
}
