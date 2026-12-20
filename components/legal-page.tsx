import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { Breadcrumbs } from "./ui";
import { LegalToc } from "./legal-toc";
import type { LegalDocument } from "@/lib/legal";
import { SITE } from "@/lib/site";

export function LegalPage({ document }: { document: LegalDocument }) {
  const related = [
    { href: "/terms", label: "Terms of use" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/refund-policy", label: "Refund and cancellation policy" },
    { href: "/acceptable-use", label: "Acceptable use policy" },
  ].filter((item) => item.href !== `/${document.slug}`);

  return (
    <>
      <header className="legal-header">
        <div className="container">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: document.shortTitle }]} withJsonLd withinContainer />
          <p className="eyebrow eyebrow-inverse">BEEVO legal</p>
          <h1>{document.title}</h1>
          <p>{document.description}</p>
          <span className="legal-updated">Last updated: {document.updated}</span>
        </div>
      </header>
      <section className="section section-canvas">
        <div className="container legal-layout">
          <LegalToc sections={document.sections.map((section) => ({ id: section.id, title: section.title }))} />
          <div className="legal-document">
            <div className="legal-intro"><p>{document.intro}</p></div>
            {document.sections.map((section, index) => (
              <section className="legal-section" id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
                <h2 id={`${section.id}-title`}>{String(index + 1).padStart(2, "0")}. {section.title}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.bullets ? <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
              </section>
            ))}
            <div className="legal-related">
              <h2>Related information and support</h2>
              <p>Read the related BEEVO documents or contact the team with a specific question.</p>
              <div className="button-row">
                {related.map((item) => <Link href={item.href} className="text-link" key={item.href}>{item.label} <ArrowUpRight size={14} aria-hidden="true" /></Link>)}
              </div>
              <p style={{ marginTop: 20, marginBottom: 0 }}><Mail size={16} aria-hidden="true" /> <a href={`mailto:${SITE.supportEmail}`} className="text-link">{SITE.supportEmail}</a></p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
