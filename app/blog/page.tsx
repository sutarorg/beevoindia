import type { Metadata } from "next";
import { BlogExplorer } from "@/components/blog-explorer";
import { Breadcrumbs, CtaBand, PageIntro } from "@/components/ui";
import { articlePlainText, articles } from "@/lib/blog";
import { pageMetadata } from "@/lib/metadata";
import { readingTime } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({
  title: "Seller guides for Indian physical-product businesses",
  description:
    "Original BEEVO guides on product photography, WhatsApp order handling, stock, pricing, catalogue writing, and launching an online store for physical products.",
  path: "/blog",
  image: { url: "/images/blog-launch.avif", width: 2560, height: 1600, alt: "An independent seller preparing a physical-product store" },
});

export default function BlogPage() {
  const cards = articles.map((article) => ({
    slug: article.slug,
    title: article.title,
    description: article.description,
    category: article.category,
    image: article.image,
    imageAlt: article.imageAlt,
    imageWidth: article.imageWidth,
    imageHeight: article.imageHeight,
    readingTime: readingTime(articlePlainText(article)),
  }));

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Resources" }, { label: "Seller guides" }]} />
      <PageIntro
        eyebrow="BEEVO seller guides"
        title={<>Practical knowledge for <span>physical-product sellers.</span></>}
        description="Original, useful guides for Indian businesses that sell physical products online—from clearer photographs and catalogue copy to stock and WhatsApp order handling."
        image="/images/blog-launch.avif"
        imageAlt="An independent seller preparing a physical-product store"
        imageWidth={2560}
        imageHeight={1600}
      />
      <section className="section section-canvas">
        <div className="container">
          <BlogExplorer articles={cards} />
        </div>
      </section>
      <CtaBand title="Turn a useful guide into your own store." description="Create your account, add physical products, and choose a fixed term when you are ready." />
    </>
  );
}
