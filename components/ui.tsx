import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, CircleCheck, MessageCircle, Store } from "lucide-react";
import type { ReactNode } from "react";
import { absoluteUrl } from "@/lib/metadata";
import { cn, jsonLdScript } from "@/lib/utils";

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className,
  external = false,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "lime" | "ghost" | "ghost-light";
  className?: string;
  external?: boolean;
}) {
  const classes = cn("button", `button-${variant}`, className);
  if (external) {
    return (
      <a href={href} className={classes} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

export function TextLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("text-link", className)}>
      {children} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

export function Eyebrow({ children, inverse = false }: { children: ReactNode; inverse?: boolean }) {
  return <p className={cn("eyebrow", inverse && "eyebrow-inverse")}>{children}</p>;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  inverse = false,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  inverse?: boolean;
}) {
  return (
    <div className={cn("section-heading", align === "center" && "section-heading-center", inverse && "section-heading-inverse")}>
      {eyebrow ? <Eyebrow inverse={inverse}>{eyebrow}</Eyebrow> : null}
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </div>
  );
}

export function Badge({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "neutral" | "lime" }) {
  return <span className={cn("badge", `badge-${tone}`)}>{children}</span>;
}

export function Breadcrumbs({
  items,
  withJsonLd = false,
  withinContainer = false,
  tone = "dark",
}: {
  items: Array<{ label: string; href?: string }>;
  withJsonLd?: boolean;
  withinContainer?: boolean;
  tone?: "dark" | "canvas" | "light";
}) {
  const jsonLd = withJsonLd
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.label,
          ...(item.href ? { item: absoluteUrl(item.href) } : {}),
        })),
      }
    : null;
  const navigation = (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} aria-current={index === items.length - 1 ? "page" : undefined}>
            {item.href && index < items.length - 1 ? <Link href={item.href}>{item.label}</Link> : <span>{item.label}</span>}
            {index < items.length - 1 ? <ChevronRight size={14} aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
  return (
    <>
      {withinContainer ? navigation : (
        <div className={cn(
          "breadcrumbs-shell",
          tone === "dark" && "breadcrumbs-shell-dark",
          tone === "canvas" && "breadcrumbs-shell-canvas",
          tone === "light" && "breadcrumbs-shell-light",
        )}>
          <div className="container">{navigation}</div>
        </div>
      )}
      {jsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      ) : null}
    </>
  );
}

export function CtaBand({
  title = "Give your physical products a clearer place to be discovered.",
  description = "Create one independent store, add your catalogue, and continue order conversations on WhatsApp.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section className="cta-band">
      <div className="container cta-band-inner">
        <div>
          <Eyebrow inverse>Ready when you are</Eyebrow>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <div className="cta-band-side">
          <div className="cta-band-actions">
            <ButtonLink href="/signup" variant="lime">
              Start selling <ArrowUpRight size={18} aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="/pricing" variant="ghost-light">
              View pricing
            </ButtonLink>
          </div>
          <ul className="cta-band-list">
            <li><CircleCheck size={17} aria-hidden="true" />One independent store per seller</li>
            <li><CircleCheck size={17} aria-hidden="true" />Physical products only</li>
            <li><CircleCheck size={17} aria-hidden="true" />Order requests continued on WhatsApp</li>
            <li><CircleCheck size={17} aria-hidden="true" />Subscription payments kept separate</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export function PageIntro({
  eyebrow,
  title,
  description,
  children,
  image = "/images/hero-seller.avif",
  imageAlt = "An independent seller arranging physical products beside a phone",
  imageWidth = 1817,
  imageHeight = 2272,
  visualLabel = "Illustrative preview",
}: {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  visualLabel?: string;
}) {
  return (
    <section className="page-hero">
      <div className="container page-hero-inner">
        <div className="page-hero-copy">
          <span className="page-hero-eyebrow"><CircleCheck size={13} aria-hidden="true" />{eyebrow}</span>
          <h1>{title}</h1>
          <p className="page-hero-description">{description}</p>
          {children ? <div className="page-hero-children">{children}</div> : null}
          <div className="page-hero-notes" aria-label="BEEVO product highlights">
            <span><Check size={14} aria-hidden="true" />One independent store</span>
            <span><Check size={14} aria-hidden="true" />Physical products only</span>
            <span><Check size={14} aria-hidden="true" />WhatsApp handoff</span>
          </div>
        </div>
        <div className="page-hero-visual" aria-label="Illustrative BEEVO store preview">
          <div className={cn("page-hero-photo", imageWidth > imageHeight && "page-hero-photo-landscape")}>
            <Image src={image} alt={imageAlt} width={imageWidth} height={imageHeight} priority sizes="(max-width: 767px) 90vw, 45vw" />
            <span className="page-hero-preview-badge">{visualLabel}</span>
          </div>
          <div className="page-hero-floating page-hero-store-card">
            <span className="page-hero-floating-icon"><Store size={19} aria-hidden="true" /></span>
            <div><strong>Your independent store</strong><span>Catalogue · your own link</span></div>
          </div>
          <div className="page-hero-floating page-hero-whatsapp-card">
            <span className="page-hero-floating-icon"><MessageCircle size={19} aria-hidden="true" /></span>
            <div><strong>WhatsApp order request</strong><span>Review · confirm · continue</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function JsonLd({ value }: { value: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(value) }} />;
}
