# BEEVO public website research

**Research reference date:** 20 December 2026  
**Access date for every source below:** 20 December 2026  
**Scope:** frontend-only public marketing site and Prompt 3 seller-dashboard frontend. No account, seller-record, order-payment, contact-message, or other live backend is implied by these historical phases. The master-repair addendum at the end records the separate additive backend drafts and their unverified live-integration status.

## Reference inspection

The supplied Google Drive file was opened through the connected Drive app. It is a WebP named `1e5ad2daf856683b06eb77144e4c3b35.webp`, 322,278 bytes, last modified 20 December 2026. The same image was supplied as an attachment and was visually inspected in the workspace viewer.

The reference is a very long, desktop-oriented full-page screenshot for a different communication product. It provides useful composition cues only: a deep forest-green hero, bright green accents, off-white sections, rounded media cards, bold geometric headings, compact navigation, and alternating light/dark editorial bands. Its communication features, customer proof, ratings, logos, and copy are not BEEVO facts and are not reused. No pixel-accuracy claim is made; the image does not provide a reliable responsive specification. Plus Jakarta Sans remains the starting typeface, as requested.

## Source notes and decisions

| Source | Publisher | Published / updated | Decision informed |
| --- | --- | --- | --- |
| https://nextjs.org/docs/app/guides/production-checklist | Next.js | Living documentation; no date shown in fetched text | Use App Router Server Components by default, client components only for interaction, Link prefetching, static rendering where possible, explicit image dimensions, and accessible error/404 states. |
| https://nextjs.org/docs/app/api-reference/functions/generate-metadata | Next.js | Living documentation; no date shown in fetched text | Keep metadata generation in Server Components; use route data for canonical, Open Graph, and article metadata. |
| https://nextjs.org/docs/app/api-reference/file-conventions/metadata | Next.js | Search result last updated 7 November 2026; accessed 20 December 2026 | Use file-based sitemap and robots conventions; restrict sitemap URLs to canonical public pages. |
| https://developers.google.com/search/docs/fundamentals/creating-helpful-content | Google Search Central | Search result dated 18 August 2022; living guidance | Write original, substantial seller guides; avoid keyword stuffing, mass thin pages, unsupported promises, and search-first copy. |
| https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap | Google Search Central | Living guidance; no date shown in fetched text | Emit absolute canonical URLs in a UTF-8 root sitemap and do not include private or non-canonical routes. |
| https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data | Google Search Central | Living guidance; no date shown in fetched text | Use JSON-LD only for information visible on the page; prefer fewer complete, accurate objects and validate before release. |
| https://developers.google.com/search/docs/appearance/structured-data/merchant-listing | Google Search Central | Living guidance; no date shown in fetched text | Do not add Product/Offer merchant markup to BEEVO's own pricing pages: BEEVO sells a software subscription, not a physical seller product. |
| https://web.dev/articles/vitals | web.dev | Published 4 May 2020; updated 31 October 2024 | Budget for LCP, INP, and CLS at the 75th percentile; prioritize stable media and small interaction bundles rather than promising universal speed. |
| https://web.dev/articles/top-cwv | web.dev | Search result dated 31 October 2024 | Use fetch priority for the hero image, lazy-load below-fold images, and reserve aspect ratios to reduce layout shift. |
| https://www.w3.org/WAI/WCAG22/quickref/ | W3C WAI | WCAG 2.2 living quick reference | Use semantic HTML, text alternatives, visible focus, labelled controls, keyboard operation, and AA contrast as acceptance criteria. |
| https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | W3C WAI | WCAG 2.2 understanding document | Make primary pointer targets at least 24 CSS px, with a comfortable 44 px target goal for important mobile controls. |
| https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html | W3C WAI | WCAG 2.2 understanding document | Provide a persistent, high-contrast focus indicator and never remove it without a visible replacement. |
| https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html | W3C WAI | WCAG 2.2 understanding document | Keep motion subtle and disable non-essential transitions under prefers-reduced-motion. |
| https://www.nngroup.com/articles/mobile-usability-update/ | Nielsen Norman Group | 22 March 2015 (page text inspected) | Prioritise content over navigation chrome on small screens, use a shallow mobile IA, and preserve useful content rather than arbitrarily removing it. |
| https://www.nngroup.com/articles/accordions-on-desktop/ | Nielsen Norman Group | 30 July 2023 (page text inspected) | Use descriptive accordion buttons, visible state, and user control; avoid automatic closing and inaccessible hidden content. |
| https://www.nngroup.com/articles/principles-visual-design/ | Nielsen Norman Group | 1 March 2020; last reviewed 1 September 2026 | Establish hierarchy through scale, spacing, contrast, and placement instead of decorative effects. |
| https://baymard.com/blog/checkout-flow-ux-optimization | Baymard Institute | 23 April 2026; updated 2 November 2026 | Keep the path to a plan explicit and predictable, label the next action, review costs before submission, and do not introduce hidden charges or manipulative checkout friction. |
| https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa | Ministry of Electronics and Information Technology | Rules page lists 14 November 2025; corrigendum listed 16 December 2025 | Use the official Rules and corrigendum as legal research sources; do not treat a summary as a substitute for the notified text. |
| https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf | Gazette of India / MeitY | Notification dated 13 November 2025 | Record the DPDP Act phased commencement accurately: initial provisions on publication, Consent Manager provisions after one year, and remaining listed provisions after eighteen months. |
| https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | Gazette of India / MeitY | Rules notification dated 13 November 2025 | Check the Rules' commencement clauses and security/transparency principles; legal copy must not claim that every later obligation is already operative on 20 December 2026. |
| https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2336151&lang=1&reg=1 | Press Information Bureau / MeitY | Posted 14 November 2026 | As of the reference date, the Consent Manager registration phase began 13 November 2026; other key provisions are scheduled for 13 May 2027. Do not describe the whole DPDP framework as fully operative. |
| https://www.indiacode.nic.in/handle/123456789/15256?sam_handle=123456789%2F1362 | India Code | Act enacted 9 August 2019; enforcement information includes 24 July 2020 | Use the Consumer Protection Act, 2019 as the primary legal reference and avoid inventing entity-specific duties or timelines. |
| https://www.consumerprotection.in/consumer-protection-e-commerce-rules-2020/ | Department of Consumer Affairs | Notification dated 23 July 2020 | Review the E-Commerce Rules where applicable; BEEVO's independent-store, non-marketplace model must be described precisely rather than relabelled as a marketplace. |
| https://www.consumerprotection.in/rule-4-duties-of-e-commerce-entities/ | Department of Consumer Affairs | Rules text, 23 July 2020 | Operator identity, addresses, grievance details, and statutory response duties require verified configuration; they are release blockers, not values to guess. |
| https://www.consumerprotection.in/rule-6-duties-of-sellers-on-marketplace/ | Department of Consumer Affairs | Rules text, 23 July 2020 | Sellers remain responsible for accurate product information, lawful content, fulfilment, and customer communication; no marketplace claims are made. |
| https://razorpay.com/docs/payments/subscriptions/workflow/?preferred-country=IN | Razorpay | Last modified 15 December 2026 | Razorpay documentation describes subscription flows generally. BEEVO's fixed one-time term and manual renewal remain the product truth; no automatic recurring billing claim is allowed. |
| https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/ | W3C WAI | Living pattern; no date shown in fetched text | Keep a labelled navigation landmark and ordered list, identify the current page, and align breadcrumbs with the shared responsive container. |
| https://developers.google.com/search/docs/appearance/structured-data/article | Google Search Central | Living guidance; no date shown in fetched text | Keep visible publication/update dates and Article markup consistent. Do not invent a named author; author attribution remains a release item until supplied. |
| https://nextjs.org/docs/app/getting-started/metadata-and-og-images | Next.js | Living documentation; no date shown in fetched text | Use `metadataBase`, explicit social image descriptors, and route-specific metadata; verify rendered tags after the production build. |
| https://nextjs.org/docs/app/api-reference/components/image | Next.js | Living documentation; no date shown in fetched text | Preserve intrinsic width/height and responsive `sizes` to reserve space and avoid unnecessary image downloads. |
| https://developers.facebook.com/documentation/sharing/webmasters/images | Meta for Developers | Updated 30 June 2026 | Use a 1200×630 social card, explicit dimensions, and a public image URL; platform preview verification remains a deployment step. |

## Supplemental research consolidated on 20 December 2026

These sources inform editorial guidance or QA only. They do not establish BEEVO features, integrations, legal identity, customer results, or performance claims.

| Source | Publisher / date evidence | Decision informed |
| --- | --- | --- |
| https://www.adobe.com/in/creativecloud/photography/discover/product-photography.html | Adobe Creative Cloud India; living page, fetched 20 December 2026 | Use clean backgrounds, controlled/diffused lighting, repeatable framing, and accurate editing as practical photography guidance. No equipment purchase or conversion claim is made. |
| https://www.storebase.in/landing/blog/product-photography-tips-online-store | StoreBase; living blog, fetched 20 December 2026 | Useful angle/shot-list ideas were considered. The page's numerical conversion/return statistics were not independently verified and are not reused. |
| https://heartsandlaserbeams.com/creative-business/creative-seller-product-photography-guide/ | Secondary maker editorial; page displays 29 July 2026, fetched 20 December 2026 | Considered for repeatable home-setup ideas only. It is not treated as authoritative evidence for BEEVO, marketplace rules, or business outcomes. |
| https://whatsappbusiness.com/policy/ | WhatsApp for Business; last updated 23 September 2026, fetched 20 December 2026 | Requires contact details plus opt-in permission, notices/permissions required by law, and honoring opt-out requests. The site does not claim that BEEVO operates a WhatsApp API or automation service. |
| https://developers.facebook.com/documentation/business-messaging/whatsapp/getting-opt-in | Meta for Developers; updated 16 June 2026, fetched 20 December 2026 | Reinforces clear business identification, opt-in categories, and clear opt-out flows. Recheck current policy before any future messaging integration. |
| https://developers.google.com/search/docs/specialty/ecommerce/designing-a-url-structure-for-ecommerce-sites | Google Search Central; living guidance, fetched 20 December 2026 | Keep persistent canonical URLs and consistent internal links/sitemaps. This does not imply that BEEVO has variant product pages or a merchant integration. |
| https://help.shopify.com/en/manual/sell-in-person/shopify-pos/inventory-management/products/variants | Shopify Help Center; living documentation, fetched 20 December 2026 | Variant-level stock is a useful general catalogue routine. It is not evidence of a Shopify or other inventory integration in BEEVO. |
| https://squareup.com/help/us/en/article/8331-set-up-inventory-tracking | Square Support Center; living documentation, fetched 20 December 2026 | Consider per-variation counts, explicit units, and periodic physical checks as seller-side operational advice only. |
| https://www.consumerprotection.in/rule-4-duties-of-e-commerce-entities/ | Department of Consumer Affairs; Rules text dated 23 July 2020, fetched 20 December 2026 | Rule 4 lists legal name, addresses, customer-care/grievance contacts, and response duties where applicable. Applicability and operator-specific values still require verified legal review; no timelines were copied into BEEVO copy. |
| https://playwright.dev/docs/accessibility-testing | Playwright; living documentation, searched 20 December 2026 | `@axe-core/playwright` provides structured `AxeBuilder.analyze()` violations. Automated axe checks supplement, rather than replace, keyboard and manual visual review. |

### Search-only lead not used as evidence

- https://business.meta.com/news/how-to-create-a-social-media-strategy/ — Meta Business search result was inspected on 20 December 2026, but direct page fetching returned HTTP 403. It may inform future campaign ideation only; no statistics, product capability, or performance claim from it is used.

## Product and conversion decisions

- **Positioning:** one independent online store per seller, physical products only, with customers handed off to the seller through WhatsApp for an order request. BEEVO is not a marketplace.
- **Payment boundary:** BEEVO subscription payments are separate from seller-customer product payments. The three fixed terms are ₹299 / 1 month, ₹799 / 3 months, and ₹2,499 / 12 months. There is no free plan or trial. All plans have the same features; renewal is manual.
- **Trust without invented proof:** use plain explanations of what happens and does not happen, transparent prices, labelled illustrative UI, and useful guides. Do not use customer counts, testimonials, ratings, awards, merchant logos, or sales claims.
- **Information architecture:** Home → Features / How it works / Use cases / Pricing / Resources, with a compact mobile menu and direct links to support and legal pages. Category pages have distinct intent and content.
- **Interaction:** progressive disclosure for FAQs and legal contents; accessible native buttons and links; real inline validation; no fake success. A valid contact submission in this frontend-only phase must produce an honest not-sent/retry-safe state until the server integration exists.
- **SEO:** canonical origin `https://beevo.in`, no trailing slash for internal routes except the root, unique metadata per indexable page, absolute sitemap URLs, and no merchant Product schema for BEEVO subscriptions.
- **Performance:** locally hosted Plus Jakarta Sans, optimised WebP/AVIF assets where available, explicit dimensions, eager hero media, lazy below-fold media, minimal client bundles, and reduced-motion support.

## Release research limitations

The reference does not supply BEEVO's legal operator identity, registered address, GSTIN, grievance officer, or verified statutory support timelines. Those details must come from verified project/configuration records before legal publication. They are tracked in `DEPLOYMENT.md`; no values are fabricated here.

No verified BEEVO article author or publication/update date was supplied. The six guides therefore omit author bylines, visible publication dates, article date metadata, and sitemap `lastModified` values rather than presenting the build date as an editorial date. Optional date fields can be restored only from editorial evidence; the publisher-only JSON-LD remains in place until a verified author is available.

## Prompt 2 authentication and onboarding research

**Access date:** 20 December 2026. These sources inform the frontend contracts and interaction design only; they do not connect Supabase or Razorpay or establish any BEEVO backend capability.

| Source | Publisher / date evidence | Decision informed |
| --- | --- | --- |
| https://supabase.com/docs/guides/auth | Supabase; living documentation, fetched 20 December 2026 | Keep authentication and authorization as server-verified responsibilities; use row-level security and verified tokens rather than trusting browser state. |
| https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&router=app | Supabase; living documentation, fetched 20 December 2026 | For Prompt 6, use `@supabase/ssr` cookie clients, refresh sessions in Next.js 16 Proxy, apply cache headers, and verify claims instead of trusting `getSession()` in server code. Server Components cannot write cookies. |
| https://supabase.com/docs/guides/auth/passwords | Supabase; living documentation, fetched 20 December 2026 | Use email/password signup and sign-in contracts, PKCE token exchange for SSR, and server-side password update after a recovery session. Recovery email requests must not reveal whether an account exists. |
| https://supabase.com/docs/guides/auth/redirect-urls | Supabase; living documentation, fetched 20 December 2026 | Configure exact production Site URL and Redirect URL allowlists in Prompt 6; validate every internal `next` destination and never trust an arbitrary external redirect. |
| https://nextjs.org/docs/app/getting-started/proxy | Next.js; last updated 29 October 2026 | Proxy runs before requests and can refresh optimistic session state, but is not a full session-management or authorization solution and does not cache `fetch` or apply Server Action directives. |
| https://nextjs.org/docs/app/guides/forms | Next.js; living documentation, search result dated 15 December 2026 | Keep interactive forms in Client Components with field-level errors and pending state; every future Server Action/Route Handler must independently authenticate, authorize, and validate untrusted input. |
| https://nextjs.org/docs/app/getting-started/server-and-client-components | Next.js; living documentation, fetched 20 December 2026 | Keep metadata and future secret-bearing server work in Server Components; isolate browser storage, form state, and event handlers in small Client Components. |
| https://nextjs.org/docs/app/guides/redirecting | Next.js; living documentation, search result dated 23 November 2026 | Use server redirects for confirmed auth outcomes and `useRouter` for client event navigation; never use client-only account state as an authorization boundary. |
| https://razorpay.com/docs/us/payments/payment-gateway/web-integration/standard/integration-steps | Razorpay; living documentation, fetched 20 December 2026 | Create a server order before Checkout, pass its `order_id` to Checkout, and verify the returned signature/server payment status before entitlement. Browser callbacks alone never activate access. |
| https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/troubleshooting-faqs | Razorpay; living documentation, search result dated 4 December 2026 | Use webhooks for asynchronous confirmation and API status reconciliation for critical user-facing flows; handle dismissal and failure without losing the draft. |
| https://www.w3.org/WAI/WCAG22/quickref/ | W3C WAI; WCAG 2.2 living quick reference | Require semantic labels, text error identification and suggestions, keyboard operation, visible/unobscured focus, target size, and AA contrast. |
| https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html | W3C WAI; WCAG 2.2 | Keep labels and format instructions persistently visible and programmatically associated with every field. |
| https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html | W3C WAI; WCAG 2.2 | Identify each invalid field in text and associate the error programmatically; do not rely on generic native validation alone. |
| https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html | W3C WAI; WCAG 2.2 | Explain how to correct known input errors while preserving entered values. |
| https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html | W3C WAI; WCAG 2.2 | Avoid asking for the same information twice in signup/onboarding; preserve prior entries across steps. Password confirmation is limited to the recovery security flow. |
| https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html | W3C WAI; WCAG 2.2 | Keep focused controls visible and avoid sticky auth chrome that can hide them. |
| https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | W3C WAI; WCAG 2.2 | Use at least 24 CSS px targets and a comfortable 44 px goal for primary mobile controls. |
| https://baymard.com/blog/checkout-flow-ux-optimization | Baymard Institute; published 23 April 2026, updated 2 November 2026 | Keep onboarding linear and predictable, make the next action explicit, support safe backward navigation, preserve data, and review the exact charge before payment. |
| https://baymard.com/research-articles/avoid-multi-column-forms | Baymard Institute; published 31 October 2023 | Use a single-column mobile form and avoid extensive multicolumn layouts that make required fields easy to miss. |

**Prompt 2 historical reference limitation:** the Google Drive connector was disabled during that earlier pass, so the newly supplied Drive reference URL could not be opened through the connector. No new font, colour, spacing, or visual-accuracy claim was made from that URL. The existing Plus Jakarta Sans and Prompt 1 tokens remain the approved fallback.

**Prompt 2 confirmation rule:** the frontend treats only explicit success payloads as confirmation. Incomplete responses remain errors, login's final destination is owned by the account resolver, and payment status must match the expected order before entitlement can be shown. Prompt 6 must repeat these checks on the server.

## Prompt 3 seller-dashboard research — 20 December 2026

These sources inform frontend structure and accessibility only. They do not establish a live BEEVO seller backend, integration, or performance result.

| Source | Publisher / evidence | Decision informed |
| --- | --- | --- |
| https://nextjs.org/docs/app/guides/production-checklist | Next.js; living documentation, fetched during Prompt 3 research | Use Server Components/layouts by default, stream route-level loading UI, avoid unnecessary private-data caching, and keep seller interactions in client boundaries. |
| https://www.nngroup.com/articles/skeleton-screens/ | Nielsen Norman Group; fetched during Prompt 3 research | Make full-page skeletons mirror the eventual page shape rather than rendering only the app frame. The 35 route loading files use overview/list/detail/editor/analytics/store/subscription/account variants. |
| https://www.w3.org/WAI/WCAG22/Techniques/html/H39 | W3C WAI; fetched during Prompt 3 research | Use table `caption` elements to associate visible titles with seller data tables; charts also have text alternatives. |
| https://www.w3.org/WAI/WCAG22/quickref/ | W3C WAI; WCAG 2.2 living quick reference | Preserve labels, keyboard operation, focus/reflow, semantic tables, and accessible error/empty states. |
| https://web.dev/articles/vitals | web.dev; living performance guidance | Treat LCP/INP/CLS as measurement goals, not guarantees; local rendered tests do not establish field Core Web Vitals. |

**Current reference status:** Google Drive is enabled in the latest connected-app note, but no new Drive file was read for Prompt 3. The existing attached reference and approved Plus Jakarta Sans/forest/lime tokens remain the visual basis; no new visual-accuracy or font-identification claim is made. Supabase and Vercel remain off.

**Prompt 3 confirmation rule:** seller mutations require explicit, shape-checked success payloads. Local media previews are never saved URLs, discount rules require bounded targets and usage limits, and missing metrics/payment states remain unavailable rather than being estimated.

## Prompt 4 customer storefront research — 20 December 2026

All sources below were fetched or inspected for this phase. They inform frontend UX and contracts only; they do not connect a seller backend, payment service, WhatsApp delivery service, or inventory system.

| Source | Publisher / dated evidence | Decision informed |
| --- | --- | --- |
| https://baymard.com/blog/checkout-flow-ux-optimization | Baymard Institute; published 23 April 2026, updated 2 November 2026 | Keep checkout linear and predictable, make forward actions explicit, preserve backward navigation and entered data, minimize fields, and avoid forced account creation or interruptions. |
| https://baymard.com/research-articles/current-state-of-checkout-ux | Baymard Institute; published 13 November 2024, updated 3 November 2026 | Make guest checkout prominent, use persistent labels, mark required/optional fields, provide inline corrective errors, and retain input after failures. |
| https://baymard.com/research-articles/current-state-ecommerce-product-page-ux | Baymard Institute; published 24 October 2023, updated 18 March 2026 | Expose variant choices as buttons rather than hidden dropdowns, keep unavailable choices visible, use useful gallery thumbnails, and prioritize mobile product name/price/variant actions. |
| https://baymard.com/blog/reduce-cart-abandonment | Baymard Institute; published 19 May 2026, updated 2 November 2026 | Show the full cost or a clearly explained estimate, keep shipping information visible, avoid hidden fees, and do not invent free shipping or delivery promises. |
| https://baymard.com/blog/audit-checkout-flow-hidden-friction | Baymard Institute; published 13 May 2026 | Audit cart persistence, cost clarity, guest access, form friction, autofill, inline validation, and recovery; test real mobile and desktop interactions as well as emulation. |
| https://nextjs.org/docs/app/getting-started/server-and-client-components | Next.js; living App Router documentation fetched 20 December 2026 | Server-render public store/collection/product content by default; isolate gallery, cart, and form browser APIs in small Client Components and pass only needed props. |
| https://nextjs.org/docs/app/guides/client-side-data-fetching | Next.js; last updated 12 October 2026 | Use server-provided initial data where possible and make any optimistic browser update reversible with rollback on failure. |
| https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data | Google Search Central; living documentation fetched 20 December 2026 | Prefer complete, accurate JSON-LD matching visible content; never add markup for invisible or private information. |
| https://developers.google.com/search/docs/appearance/structured-data/merchant-listing | Google Search Central; living documentation fetched 20 December 2026 | Add Product/Offer markup only when product, price, availability, seller, and any shipping/return facts are visible and verified; validate with Rich Results Test before production claims. |
| https://developers.google.com/search/docs/appearance/structured-data/product | Google Search Central; living documentation fetched 20 December 2026 | Distinguish merchant listing markup from editorial product snippets; do not invent reviews, ratings, shipping, or availability. |
| https://web.dev/articles/vitals | web.dev; published 4 May 2020, updated 31 October 2024 | Measure LCP ≤2.5s, INP ≤200ms, and CLS ≤0.1 at the 75th percentile as goals, not universal guarantees; reserve image dimensions and limit third-party widgets. |
| https://www.w3.org/WAI/WCAG22/quickref/ | W3C WAI; WCAG 2.2 living quick reference | Require text alternatives, keyboard operation, visible focus, reflow, semantic controls, and accessible loading/error/empty states. |
| https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html | W3C WAI; WCAG 2.2 | Keep labels and format instructions persistently visible and programmatically associated with every checkout field. |
| https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html | W3C WAI; WCAG 2.2 | Identify the exact invalid field in text and explain the correction; do not rely only on native or generic validation. |

### Prompt 4 design and commerce decisions

- **Guest request flow:** no customer account or Razorpay step. The browser may validate contact/address fields, but only a durable server response can produce “Order request saved.” WhatsApp opening, message delivery, and seller confirmation remain separate states.
- **Pricing and shipping:** browser prices are snapshots for preview only. Unknown shipping is labelled “confirmed by the seller”; never display ₹0, free shipping, a delivery date, or a final authoritative total without server-backed facts.
- **Cart:** persist a cart scoped by the canonical store slug, with variant IDs and quantities. Never merge carts across stores. Local add/update/remove feedback is reversible and does not represent server stock confirmation.
- **Product discovery:** use real published products and categories only. Search, sort, filters, related products, and counts must come from the same store/resource response. Empty and unavailable states are explicit.
- **Variants and gallery:** use visible button selectors with selected/unavailable states, variant-specific price/stock where returned, touch/keyboard thumbnails, and an accessible dialog lightbox. Out-of-stock products cannot offer an enabled add-to-cart action.
- **Checkout and privacy:** required fields are full name, mobile number, address lines, locality, city, state, and Indian PIN code; email and order note are optional. Preserve input on validation/server failure and reuse one idempotency key for the intended attempt. Order references alone never grant access to customer PII.
- **Preview gallery:** four clearly labelled showcase configurations are isolated demonstration content, not publishable themes, merchant inventory, testimonials, or a public theme picker. The production storefront has one standard renderer with bounded seller branding.
- **SEO and performance:** eligible published store/product/collection pages may be indexable; cart, checkout, confirmation, tracking, and unpublished resources are noindex. Use responsive AVIF/WebP images with dimensions, lazy loading below the fold, and no autoplay/heavy widgets. Local tests do not establish field Core Web Vitals.

## Prompt 5 super-admin research — accessed 20 December 2026

These sources were fetched for the frontend-only administration phase. They guide security boundaries and accessible interaction design; they do not connect Supabase, Razorpay, a test service, or a production backend.

| Source | Publisher / evidence | Decision informed |
| --- | --- | --- |
| https://nextjs.org/docs/app/getting-started/proxy | Next.js; page last updated 29 October 2026 | Proxy can refresh sessions and perform request-time redirects, but is not a complete session-management or authorization solution. Prompt 6 must keep authoritative checks in server code. |
| https://nextjs.org/docs/app/guides/authentication | Next.js; living App Router authentication guide | Validate authorization before mutations and use server-side authentication/authorization rather than trusting browser state. |
| https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&router=app | Supabase; living SSR guide | Use per-request cookie-aware server clients and verified claims; do not trust an unverified session cookie or `getSession()` for protection. |
| https://supabase.com/docs/guides/database/postgres/row-level-security | Supabase; living RLS guide | Enable RLS and least-privilege grants on exposed tables; service-role access bypasses RLS and must remain server-only. |
| https://supabase.com/docs/guides/getting-started/api-keys | Supabase; living API-key guide | Publishable keys may ship to browsers; secret/service-role keys must never be exposed to the admin UI. |
| https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html | OWASP Cheat Sheet Series | Enforce least privilege, deny by default, validate permissions on every request, and make authorization failures auditable. |
| https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html | OWASP Cheat Sheet Series | Record security and operational events with correlation context while keeping sensitive payloads and stack traces out of admin views. |
| https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html | OWASP Cheat Sheet Series | High-risk actions need server-side authorization and clear “what you see is what you sign” confirmation of significant target data. |
| https://www.w3.org/WAI/WCAG22/quickref/ | W3C WAI; WCAG 2.2 living quick reference | Require keyboard operation, visible focus, labels, textual errors, name/role/value semantics, and reflow. |
| https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html | W3C WAI; WCAG 2.2 | Keep filter, login, reason, and confirmation labels persistently visible and programmatically associated. |
| https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html | W3C WAI; WCAG 2.2 | Identify invalid fields in text and preserve corrective context after failed actions. |
| https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html | W3C WAI; WCAG 2.2 | Give custom tabs, dialogs, status controls, and disclosures programmatic names, roles, states, and values. |
| https://www.w3.org/WAI/WCAG22/Understanding/reflow.html | W3C WAI; WCAG 2.2 | Support 320px reflow; data tables may scroll in two dimensions but page content and controls must remain usable. |
| https://www.w3.org/WAI/tutorials/tables/ | W3C WAI tables tutorial | Use semantic `th`/`td` markup, captions, and header scopes; provide a mobile card alternative rather than relying on visual styling alone. |
| https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/ | W3C WAI-ARIA Authoring Practices | Trap focus in high-risk modals, support Escape, label the dialog, and return focus to the invoking control. |
| https://sre.google/sre-book/managing-incidents/ | Google SRE Book, chapter 14 | Use sanitized operational alerts, correlation context, clear ownership, and recovery states instead of exposing raw failures. |
| https://razorpay.com/docs/payments/webhooks/ | Razorpay; page last modified 8 October 2026 | Webhooks are asynchronous notifications, not proof by themselves; use server-side API verification/reconciliation and never expose raw provider payloads. |

### Prompt 5 frontend decisions

- Only `/admin/login` and `/admin` are page routes. Workspace sections are internal tabs within `/admin`; no public registration, seller self-promotion, or hidden-URL authorization mechanism is introduced.
- The browser never stores an `isAdmin` flag, service-role key, provider secret, raw webhook payload, card/bank/VPA data, or stack trace. A server-issued session response is the only source for the displayed operator identity and trusted Production/Staging indicator.
- The current frontend has no Prompt 6 session or registry service. `/admin` therefore denies by default and shows a safe configuration/access state. Workspace data components are written against typed APIs but render no records or metrics until a verified server response supplies them.
- Platform subscription receipts and seller-reported customer-order ledger entries remain separate. No MRR, platform-income total, payment-success action, or delivery claim is inferred.
- Store lifecycle and subscription interventions require a target review, mandatory reason, impact warning, explicit final confirmation, pending/duplicate protection, and a backend-confirmed audit result. Registry role changes and deletion are not exposed.
- Tables use semantic headers, stable server query sorting, pagination, and mobile cards. High-risk dialogs follow the WAI-ARIA modal pattern; non-destructive details use side panels.

### Prompt 5 implementation evidence — 20 December 2026

- The frontend now has `/admin/login` and `/admin` only, with `?section=` workspace navigation and no additional public admin page routes.
- Real disconnected browser checks confirm zero admin API requests during login render/validation and zero operational requests on the denied protected page. The only login submission request is `POST /api/admin/login`, which returns the real `503 not_configured` boundary.
- Unit coverage includes safe-destination rejection, verified server-session shape, distinct access failures, empty pagination, intervention validation, and the real no-store unavailable response. External server-returned destinations are rejected rather than replaced with an apparently safe fallback.
- Real login and configuration-error captures at 390px, 768px, and 1440px are in ignored `qa/admin/`; all six report no horizontal overflow. Axe reports no WCAG A/AA violations on those pages at mobile and desktop widths.
- Full verification after the frontend pass: typecheck, lint, unit **30/30**, production build, and Playwright **68 passed / 4 existing opt-in captures skipped**. Allowed-admin/internal-section captures and genuine authorization/mutation tests remain blocked because Prompt 6 services are disconnected; no mocks or demo admin data are used.

## Master production-readiness repair research — 20 December 2026

This section records the implementation research for the additive repair migrations `20261221000006` through `20261221000009`. It is a design and verification reference, not evidence that a production Supabase project, Razorpay account, Resend domain, or public deployment has been connected. Sources were fetched on 20 December 2026 unless a living-page date is shown below.

| Source | Publisher / date evidence | Decision informed |
| --- | --- | --- |
| https://supabase.com/docs/guides/database/postgres/row-level-security | Supabase; living RLS guide, fetched 20 December 2026 | Enable RLS and set grants together. Revoking default grants matters because policies do not remove privileges; `service_role` bypasses RLS and must remain server-only. Test allow and deny cases for each exposed operation. |
| https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&router=app | Supabase; living SSR guide, fetched 20 December 2026 | Use request-scoped cookie clients and verified Auth identity. Server Components cannot write cookies; route handlers/proxy own session writes and private responses must not be cached. |
| https://nextjs.org/docs/app/api-reference/functions/cookies | Next.js; living API reference, fetched 20 December 2026 | Read request cookies asynchronously and set outgoing cookies in a Route Handler. Use `httpOnly`, `secure`, `sameSite`, a narrow `path`, and `maxAge`; do not put private order credentials in Server Component props or metadata. |
| https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html | OWASP Cheat Sheet Series; living guidance, fetched 20 December 2026 | Generate session identifiers with a CSPRNG and at least 64 bits of entropy, expire them, and protect them from script and cross-site disclosure. BEEVO uses 32 random bytes and a one-hour server-side expiry. |
| https://www.postgresql.org/docs/current/transaction-iso.html | PostgreSQL; current transaction isolation documentation, fetched 20 December 2026 | Row locks, unique constraints, and transaction rollback are the basis for inventory and idempotency checks. Disposable tests do not prove behavior under every production concurrency/isolation configuration. |
| https://razorpay.com/docs/webhooks/best-practices | Razorpay; last modified 8 October 2026, fetched 20 December 2026 | Webhooks have at-least-once delivery and may arrive out of order. Check `x-razorpay-event-id`, return 2xx only after successful consumption, and keep reconciliation idempotent. |
| https://razorpay.com/docs/webhooks/validate-test | Razorpay; last modified 5 December 2026, fetched 20 December 2026 | Verify the signature over the raw request body before parsing; use the unique event header for duplicate detection and API verification for critical payment state. Test in Razorpay Test mode at a public staging URL. |
| https://resend.com/docs/send-with-nodejs | Resend; living Node.js guide, fetched 20 December 2026 | Keep the Resend API key in the server environment and use a verified sender domain. A provider acceptance is recorded only after a real response; queued/failed outbox states are not delivery claims. |

### Repair decisions and evidence limits

- **Entitlement and tenancy:** commerce RPCs repeat verified Auth UUID, active seller/store, and unexpired subscription checks in the database. Account, subscription history, renewal, and recovery routes deliberately use verified-identity checks without active-commerce entitlement. Direct authenticated table mutations remain revoked by the earlier operations migration; RLS remains a second boundary for owner-scoped reads.
- **Inventory:** checkout, stock decrement, reservation, ledger, discount, and order-item writes share one database transaction. Confirmation does not decrement stock again; cancellation/expiry restores a reserved quantity once. A fully expired order is closed with matching events; a partially expired order cannot be confirmed until reviewed.
- **Order access:** new checkout responses contain only a sanitized order and optional WhatsApp handoff. A random HttpOnly cookie is scoped to the store API path and one-hour expiry. Confirmation/tracking require a matching store/reference/session hash; an older raw-token URL is exchanged once and then removed from the browser address bar.
- **Webhooks:** the provider event header is required and must agree with a body id when one is present. Insert-first claiming uses the unique `webhook_events.event_id` constraint. Signature verification still covers the raw body, and payment reconciliation fetches the provider payment rather than trusting the webhook payload.
- **Durable email:** contact persistence and outbox enqueue remain one transaction. A server-only scheduler claims bounded batches with leases and claim tokens, retries transient failures with backoff, and records only safe errors/counts. No browser endpoint accepts a recipient or message body for the worker.
- **Evidence boundary:** the current automated evidence is TypeScript, ESLint, unit tests, a disposable PGlite/Auth-stub migration fixture, and a production Next.js build. Live Supabase RLS/grants, Auth recovery, Razorpay signatures/provider fetches, Resend delivery, scheduler execution, and real browser cookie behavior remain release QA items until credentials/access are available.

## Operational completion research — 20 December 2026 (UTC)

Baseline inspected: `e219551f69b3ed07568d3357a741803f7d447594`. Official documentation was searched before this pass; the sources are living documents and should be checked again at deployment.

- [Next.js authentication](https://nextjs.org/docs/app/guides/authentication), [data security](https://nextjs.org/docs/app/guides/data-security) and [Proxy](https://nextjs.org/docs/app/getting-started/proxy): enforce authorization near data and in every handler, not only Proxy or UI. Installed Next 16.5.3 route-handler/auth/Proxy guides were also read. Private responses must not enter shared caches.
- [Supabase RLS testing](https://supabase.com/docs/guides/database/postgres/testing-row-level-security), [database functions](https://supabase.com/docs/guides/database/functions) and [testing](https://supabase.com/docs/guides/local-development/testing/overview): test allows and denials under real roles and through PostgREST; prefer invoker functions, restrict definer execute privileges and pin search paths. PGlite/Auth stubs do not establish actual Supabase behavior.
- [Razorpay webhooks](https://razorpay.com/docs/webhooks/) and [validation](https://razorpay.com/docs/webhooks/validate-test): verify the raw body; retain provider event identity, expect duplicate and out-of-order events and independently reconcile provider state. An automatic retry preserves its event ID; the simulator's manual retry can produce a new one, so event ID alone does not replace state idempotency.
- [Resend email API](https://resend.com/docs/api-reference/emails/send-email) and [webhook verification](https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests): provider idempotency keys expire after 24 hours; accepted is not delivered; verify raw webhook bodies and Svix headers before updating delivery state. Review retries extending beyond the provider's window as a release risk.
- [Cloudflare R2 signed URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) and [CORS](https://developers.cloudflare.com/r2/buckets/cors/): signed URLs are bearer credentials, use short lifetimes and narrowly scoped CORS, and do not assume that signing proves file content.
- [Vercel Schedules](https://vercel.com/docs/schedules), [configuration](https://vercel.com/docs/schedules/configuration), [run handling](https://vercel.com/docs/schedules/handle-runs), and [limits](https://vercel.com/docs/schedules/limits): Schedules is the current beta product, while Cron Jobs is legacy. Path targets use a CRON_SECRET bearer header and do not retry failed runs; queue targets retry. Hobby allows at most one run per 15 minutes with a 15-minute jitter and usage caps. Plan and dashboard configuration are not known in this workspace, so neither deployed scheduling nor timing is proven.
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [large sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/large-sitemaps), and [canonicals](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls): only eligible canonical URLs; accurate lastmod; maximum 50,000 URLs or 50 MB per sitemap. Google ignores priority/changefreq; inclusion never guarantees indexing.
- [Playwright trace viewer](https://playwright.dev/docs/trace-viewer) and [best practices](https://playwright.dev/docs/best-practices): isolate tests, exercise user-visible behavior, retain failure traces and avoid interpreting mocked provider responses as integration proof.
- [Web Vitals](https://web.dev/articles/vitals): LCP 2.5 s, INP 200 ms and CLS 0.1 are evaluated at the 75th percentile of field visits segmented by device. No field measurement has been performed here.

The available workspace has no configured provider credentials, local PostgreSQL executable, Docker or Supabase CLI. No provider, production migration, scheduler, RLS/PostgREST, or real concurrency test was performed during the baseline.
