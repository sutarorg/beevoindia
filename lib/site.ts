export const SITE = {
  name: "BEEVO",
  url: "https://beevo.in",
  supportEmail: "tejassutar.business@gmail.com",
  description:
    "Build your own online store for physical products and receive order requests through WhatsApp.",
} as const;

export const primaryNavigation = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/use-cases", label: "Use cases" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Resources" },
] as const;

export const planFeatures = [
  "One independent online store",
  "Physical product catalogue",
  "Size and colour variants",
  "Stock details for each variant",
  "WhatsApp order-request handoff",
  "Order request management",
  "Basic store insights",
  "Seller-controlled brand details",
] as const;

export type PlanId = "month" | "quarter" | "year";

export type Plan = {
  id: PlanId;
  term: string;
  price: number;
  description: string;
};

export const plans: readonly Plan[] = [
  {
    id: "month",
    term: "1 month",
    price: 299,
    description: "A short fixed term with the full feature set.",
  },
  {
    id: "quarter",
    term: "3 months",
    price: 799,
    description: "A longer fixed term with exactly the same product features.",
  },
  {
    id: "year",
    term: "12 months",
    price: 2499,
    description: "A full-year fixed term with exactly the same product features.",
  },
] as const;

export function formatPrice(price: number) {
  return `₹${price.toLocaleString("en-IN")}`;
}

export const footerGroups = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/use-cases", label: "Use cases" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/blog", label: "Seller guides" },
      { href: "/faq", label: "FAQs" },
      { href: "/about", label: "About BEEVO" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
      { href: "/refund-policy", label: "Refund policy" },
      { href: "/acceptable-use", label: "Acceptable use" },
    ],
  },
] as const;
