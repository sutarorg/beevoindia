import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { FaqList } from "@/components/faq-list";
import { Breadcrumbs, ButtonLink, CtaBand, PageIntro } from "@/components/ui";
import { faqGroups } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Frequently asked questions about BEEVO",
  description:
    "Answers about BEEVO getting started, physical products, WhatsApp order requests, fixed plans and payments, store management, and account security.",
  path: "/faq",
});

export default function FaqPage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "FAQ" }]} withJsonLd />
      <PageIntro
        eyebrow="Frequently asked questions"
        title={<>Clear answers before you <span>build your store.</span></>}
        description="Find practical information about physical products, WhatsApp order requests, fixed subscription terms, store management, and account security."
        image="/images/jewellery.avif"
        imageAlt="Illustrative physical jewellery arranged for a seller catalogue"
        imageWidth={1817}
        imageHeight={2272}
      >
        <div className="button-row"><ButtonLink href="/signup">Start selling</ButtonLink><ButtonLink href="/contact" variant="secondary">Ask a question</ButtonLink></div>
      </PageIntro>
      <section className="section section-canvas">
        <div className="container faq-page-layout">
          <aside className="faq-side-note">
            <MessageCircle size={24} aria-hidden="true" />
            <h2>Still wondering about something?</h2>
            <p>Send a specific question to the BEEVO team. The contact form will only confirm delivery after a real server accepts it.</p>
            <ButtonLink href="/contact" variant="lime">Contact BEEVO</ButtonLink>
            <ButtonLink href="/how-it-works" variant="ghost-light">Review the journey</ButtonLink>
          </aside>
          <FaqList groups={faqGroups} expandAll />
        </div>
      </section>
      <CtaBand title="Have the answers? Start with your account." description="Create one independent store for your physical products and choose a fixed term when you are ready." />
    </>
  );
}
