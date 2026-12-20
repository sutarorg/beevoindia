import type { Metadata } from "next";
import { SITE } from "./site";

export type MetadataImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

export const defaultSocialImage: MetadataImage = {
  url: "/images/og-beevo.webp",
  width: 1200,
  height: 630,
  alt: "An independent seller arranging physical products beside a phone",
};

function socialImageFor(image: MetadataImage): MetadataImage {
  if (image.url === defaultSocialImage.url) return defaultSocialImage;
  const match = /^\/images\/([a-z0-9-]+)\.(?:avif|webp)$/i.exec(image.url);
  if (!match) return defaultSocialImage;
  // Keep AVIF artwork for Next/Image, but use a widely shareable social derivative.
  return {
    url: `/images/og-${match[1]}.webp`,
    width: 1200,
    height: 630,
    alt: image.alt,
  };
}

export function pageMetadata({
  title,
  description,
  path,
  image = defaultSocialImage,
}: {
  title: string;
  description: string;
  path: string;
  image?: MetadataImage;
}): Metadata {
  const canonical = path === "/" ? SITE.url : `${SITE.url}${path}`;
  const socialImage = socialImageFor(image);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      siteName: SITE.name,
      title,
      description,
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage.url],
    },
  };
}

export function absoluteUrl(path: string) {
  return path === "/" ? SITE.url : `${SITE.url}${path}`;
}
