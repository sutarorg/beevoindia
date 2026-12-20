import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Clock } from "lucide-react";
import { Breadcrumbs, ButtonLink, JsonLd } from "@/components/ui";
import { articlePlainText, articles, getArticle } from "@/lib/blog";
import { absoluteUrl, pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { readingTime } from "@/lib/utils";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}


export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return pageMetadata({ title: "Guide not found", description: "This BEEVO seller guide is not available.", path: `/blog/${slug}` });
  const base = pageMetadata({
    title: article.title,
    description: article.description,
    path: `/blog/${article.slug}`,
    image: { url: article.image, width: article.imageWidth, height: article.imageHeight, alt: article.imageAlt },
  });
  return {
    ...base,
    title: { absolute: article.title },
    openGraph: {
      ...base.openGraph,
      type: "article",
      ...(article.publishedAt ? { publishedTime: article.publishedAt } : {}),
      ...(article.updatedAt ? { modifiedTime: article.updatedAt } : {}),
    },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();
  const time = readingTime(articlePlainText(article));
  const related = article.relatedSlugs.map((relatedSlug) => getArticle(relatedSlug)).filter((item) => Boolean(item));
  const canonical = absoluteUrl(`/blog/${article.slug}`);
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    image: [`${SITE.url}${article.image.replace(/\.avif$/, ".webp")}`],
    ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
    ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
    mainEntityOfPage: canonical,
    publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };

  return (
    <>
      <JsonLd value={articleJsonLd} />
      <article>
        <header className="article-header">
          <div className="container article-header-inner">
            <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Resources", href: "/blog" }, { label: "Seller guides", href: "/blog" }, { label: article.category }]} withJsonLd withinContainer />
            <p className="eyebrow">{article.category}</p>
            <h1>{article.title}</h1>
            <p className="article-header-description">{article.description}</p>
            <div className="article-byline">
              <span className="article-byline-item"><Clock size={15} aria-hidden="true" /> {time} min read</span>
              <span>BEEVO seller guide</span>
            </div>
          </div>
        </header>
        <div className="container article-cover">
          <div className="image-frame"><Image src={article.image} alt={article.imageAlt} width={article.imageWidth} height={article.imageHeight} priority sizes="(max-width: 1200px) 100vw, 1200px" /><span className="article-cover-badge">Seller guide</span></div>
          <div className="image-caption">Original illustrative cover image · no customer endorsement or merchant story is implied</div>
        </div>
        <div className="container section article-layout">
          <div className="article-body">
            {article.sections.map((section) => (
              <section className="article-section" key={section.heading}>
                <h2>{section.heading}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                {section.bullets ? <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul> : null}
              </section>
            ))}
            <div className="info-panel" style={{ marginTop: 30 }}>
              <h2>Ready to build your own store?</h2>
              <p>BEEVO is for physical products only. Create one independent store and continue order requests through WhatsApp.</p>
              <ButtonLink href="/signup">Start selling <ArrowUpRight size={17} aria-hidden="true" /></ButtonLink>
            </div>
          </div>
          <aside className="article-sidebar article-sidebar-dark">
            <h2>Keep reading</h2>
            <p>Related guides to help with your physical catalogue and order workflow.</p>
            <div className="related-guides">
              {related.map((relatedArticle) => relatedArticle ? (
                <Link href={`/blog/${relatedArticle.slug}`} className="related-guide" key={relatedArticle.slug}>
                  <span className="related-guide-image"><Image src={relatedArticle.image} alt="" width={relatedArticle.imageWidth} height={relatedArticle.imageHeight} sizes="64px" /></span>
                  <span className="related-guide-copy"><strong>{relatedArticle.title}</strong><span>{relatedArticle.category} · {readingTime(articlePlainText(relatedArticle))} min read</span></span>
                </Link>
              ) : null)}
            </div>
            <ButtonLink href="/blog" variant="secondary">All seller guides</ButtonLink>
            <ButtonLink href="/pricing" variant="ghost-light">View BEEVO pricing</ButtonLink>
          </aside>
        </div>
      </article>
    </>
  );
}
