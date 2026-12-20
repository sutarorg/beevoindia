import type { Metadata } from "next";
import { HomeReference } from "@/components/home-reference";
import { JsonLd } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Online store builder for Indian physical-product sellers",
  description:
    "Build your own BEEVO online store for physical products and receive order requests through WhatsApp. Fixed subscription terms from ₹299.",
  path: "/",
});

export default function HomePage() {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/icon.svg`,
    description: SITE.description,
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: SITE.url,
    description: SITE.description,
    publisher: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };

  return (
    <>
      <JsonLd value={[organizationJsonLd, websiteJsonLd]} />
      <HomeReference />
    </>
  );
}
