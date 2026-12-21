import type { Metadata, Viewport } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
import "./design-system.css";
import "./secondary-pages.css";
import "./auth.css";
import "./dashboard.css";
import "./store.css";
import "./admin.css";
import { ConditionalSiteHeader, ConditionalSiteFooter } from "@/components/site-chrome";
import { defaultSocialImage } from "@/lib/metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "BEEVO — Your own online store + WhatsApp order requests",
    template: "%s | BEEVO",
  },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE.url,
    siteName: SITE.name,
    title: "BEEVO — Your own online store + WhatsApp order requests",
    description: SITE.description,
    images: [defaultSocialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "BEEVO — Your own online store + WhatsApp order requests",
    description: SITE.description,
    images: [defaultSocialImage.url],
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#052e21",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <ConditionalSiteHeader />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <ConditionalSiteFooter />
      </body>
    </html>
  );
}
