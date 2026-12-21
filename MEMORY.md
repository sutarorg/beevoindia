# BEEVO product and frontend memory

## Product truth

BEEVO is a SaaS store builder for Indian small businesses, independent sellers, creators, and Instagram sellers. It is not a marketplace. Each seller owns one independent store and sells physical products only. Customers submit an order request and are handed off to the seller through WhatsApp; BEEVO does not collect seller-customer order payments. Razorpay is used only for BEEVO subscription payments in the later integration phase.

There is no free plan and no free trial. The fixed one-time terms are ₹299 for 1 month, ₹799 for 3 months, and ₹2,499 for 12 months. Every plan has the same product features. Renewal is manual; no automatic recurring billing claim is permitted. Product/store CTAs go to `/signup`; plan CTAs continue through account/store eligibility and then server-owned Razorpay subscription checkout. The browser never supplies the final price.

Do not advertise digital products, downloads, services, hybrid products, marketplace functionality, shipping integrations, courier tracking, tax automation, GST features, inventory integrations, payment gateways for customer orders, or unverified WhatsApp API automation.

## Public route inventory

- `/` — approved nine-section reference-guided home: dark split hero, flat-lay/Bridging the gap split, four-step process strip, six-card feature grid, dark three-row product showcase, seller workflow, two resource cards, CTA panel, and dark support footer.
- `/about` — purpose, audience, philosophy, boundaries, CTA.
- `/features` — seller-task features and explicit handoff/payment boundaries.
- `/how-it-works` — numbered account, verification, onboarding, plan, product, publishing, sharing, and WhatsApp journey.
- `/pricing` — three fixed terms, identical entitlements, exclusions, renewal/expiry and payment explanations.
- `/use-cases` — curated physical-product index.
- `/use-cases/clothes` — clothing-specific catalogue, sizing, stock and WhatsApp ordering.
- `/use-cases/jewellery` — jewellery-specific presentation, variants, care/details and WhatsApp ordering.
- `/use-cases/instagram-sellers` — moving an Instagram physical catalogue into an independent store.
- `/use-cases/small-business` — small-business physical catalogue and order management.
- `/use-cases/digital-products` — permanent redirect to `/use-cases/small-business`; not a live navigation or sitemap destination.
- `/blog` — editorial index with working category/search filters.
- `/blog/[slug]` — original, substantial physical-product seller guides; only the defined slugs are valid.
- `/faq` — grouped accessible accordions covering the six requested topics.
- `/contact` — validated contact form with an honest frontend-only not-sent state until Prompt 6 supplies durable server acceptance.
- `/terms`, `/privacy`, `/refund-policy`, `/acceptable-use` — full customer-facing documents with numbered sections and active-section contents.
- `/signup`, `/login` — account destinations required by CTAs/navigation; frontend integration boundaries, never fake account or payment success.
- `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback` — focused recovery/verification routes with non-enumerating copy, safe callback redirects, and no token exposure.
- `/onboarding`, `/onboarding/payment` — five-step seller draft/setup review and separate fixed-term subscription payment state machine.
- `/dashboard` and 34 sibling seller routes — Prompt 3 responsive seller workspace with orders, products, categories/discounts, store, insights, account/security/notifications, and subscription screens. Protected records remain backend-dependent; no access or records are fabricated.

## Shared design system

The supplied SARI WebP and BEEVO PNG were inspected as full-page references and in 15 saved crops. The approved composition combines the SARI forest/lime visual language with the BEEVO home-page order and content structure. The exact reference font file/name was not identifiable; Plus Jakarta Sans is the approved closest available match, not a claim of exact font identification. Unsupported testimonials, ratings, competitor comparisons, and unverified article attribution are intentionally replaced with labelled BEEVO-safe alternatives.

- **Typography:** Plus Jakarta Sans, locally hosted through the font package; weights 400, 500, 600, 700, 800. Display headings use 700/800 with tight tracking; body uses 400/500; labels use 600/700. Never substitute Arial, Roboto, or a generic system font as the primary face.
- **Colour tokens:** `--brand-950: #052e21` (deep forest), `--brand-900: #0c3d2c`, `--brand-800: #124936`, `--brand-700: #1d5c40`, `--brand-500: #35875e`, `--lime: #b8f135`, `--lime-soft: #efffd8`, `--ink: #10261d`, `--muted: #5c6a62`, `--surface: #ffffff`, `--canvas: #f5f7f2`, `--cream: #edf0eb`, `--line: #dce3da`, `--error: #b42318`, `--success: #157347`.
- **Type scale:** `--text-xs: 0.75rem`, `--text-sm: 0.875rem`, `--text-base: 1rem`, `--text-lg: 1.125rem`, `--text-xl: 1.25rem`, `--text-2xl: clamp(1.5rem, 2.5vw, 2rem)`, `--text-3xl: clamp(2rem, 4vw, 3rem)`, `--text-hero: clamp(2.65rem, 6vw, 5.4rem)`.
- **Space/radius:** 4px base spacing; container `--container: 1200px`; section padding `clamp(4rem, 8vw, 7.5rem)`; radii `--radius-sm: 10px`, `--radius-md: 18px`, `--radius-lg: 28px`, `--radius-pill: 999px`.
- **Borders/shadows/focus:** 1px `--line`; soft shadow `0 18px 50px rgba(6,47,41,.08)`; focus ring `3px solid var(--lime)` with `3px` offset, plus a dark outer ring where needed.
- **Breakpoints:** 640px small tablet, 768px tablet, 1024px desktop, 1280px wide. Mobile-first CSS; no horizontal overflow at 320px.
- **Components:** shared header/footer, buttons, cards, badges, breadcrumbs, accordions, forms, alerts, tables, legal TOC, editorial article layouts, and illustrative product UI. `components/home-reference.tsx` owns the approved home composition; its styles are isolated under `.home-reference` in `app/globals.css`. Use SVG/CSS icons and diagrams rather than generated icon images.
- **Motion:** short 160–220ms transitions, immediate pressed state, and `prefers-reduced-motion: reduce` disabling non-essential movement.

## Asset rules and manifest

Use original, coherent imagery with a warm natural-light Indian seller aesthetic. No text baked into images, watermarks, other-company logos, fake screenshots, or endorsements. Illustrative interface panels are explicitly labelled “Illustrative preview” and are built with HTML/SVG/CSS. Generate at most 10 images in one generation session; use WebP/AVIF derivatives and explicit width/height/aspect ratio. Hero media is eager and high priority; below-fold media is lazy.

Planned local assets:

- `public/images/hero-seller.webp` — Indian independent seller with physical goods and a phone/storefront concept.
- `public/images/clothes.webp` — physical clothing catalogue photography.
- `public/images/jewellery.webp` — physical jewellery still life.
- `public/images/instagram-seller.webp` — creator packing physical orders.
- `public/images/small-business.webp` — small physical-goods business workspace.
- `public/images/about-studio.webp` — thoughtful seller/product-making scene.
- `public/images/blog-photography.webp`, `public/images/blog-whatsapp.webp`, `public/images/blog-stock.webp`, `public/images/blog-launch.webp` — useful editorial covers.
- `public/images/og-beevo.webp` — original social sharing card artwork without unsupported claims.

Verified with `sharp@0.35.6` on 20 December 2026:

| Artwork | Page-image dimensions | Social derivative |
| --- | --- | --- |
| `about-studio` | 2336×1752 | `og-about-studio.webp` — 1200×630 WebP |
| `blog-launch`, `blog-photography`, `blog-stock`, `blog-whatsapp` | 2560×1600 | Corresponding `og-*.webp` — 1200×630 WebP |
| `clothes`, `hero-seller`, `instagram-seller`, `jewellery` | 1817×2272 | Corresponding `og-*.webp` — 1200×630 WebP |
| `small-business` | 2336×1752 | `og-small-business.webp` — 1200×630 WebP |
| `og-beevo` | — | `og-beevo.webp` — 1200×630 WebP |

Each page artwork has an AVIF/WebP pair under `public/images/`. Next/Image uses the AVIF/WebP source with explicit intrinsic dimensions; Open Graph and Twitter metadata use the 1200×630 WebP derivatives. If an asset cannot be generated, use a labelled CSS/SVG illustration rather than a fabricated product screenshot or stock claim.

## Page states and integration boundaries

Every route has a semantic H1, logical headings, useful links, responsive/empty/error states where applicable, and metadata. Loading UI is used only for real asynchronous work. There are no fake form-success messages, dead CTAs, `href="#"`, lorem ipsum, or disabled placeholder buttons. Contact/account integration functions are typed in `lib/integrations`; a missing server connection produces an explicit not-sent/error state. Prompt 6 owns durable persistence, transactional email, account eligibility, and server-owned plan/payment configuration.

## Editorial attribution and dates

No verified BEEVO article author or publication/update date was supplied. Do not add an author, visible publication date, Open Graph article date, JSON-LD date, or sitemap `lastModified` from the build date. The current guides intentionally omit those values; optional fields in `lib/blog.ts` can be populated only from editorial evidence. JSON-LD uses the BEEVO publisher rather than an invented author.

## Research and release notes

See `RESEARCH.md` for source URLs, publishers, dates, access date, decisions, and research limitations. See `ROUTE_CHECKLIST.md` for implementation verification and exact QA outcomes. See `DEPLOYMENT.md` for release blockers, Search Console verification, analytics consent/privacy treatment, and performance budgets. See `PROMPT3_HANDOFF.md` for the 35-route seller dashboard and current QA. See `PROMPT6_HANDOFF.md` for the typed Supabase/Razorpay integration contract. Prompt 2 and Prompt 3 frontends are implemented; Prompt 6 durable backend integration, durable contact/email, and verified legal operator details remain release blockers.

## Prompt 2 seller account frontend

- The focused routes use the existing Plus Jakarta Sans and Prompt 1 forest/lime tokens. Marketing chrome is hidden on focused routes; mobile shows the form before lightweight editorial decoration.
- Signup requires only email, one password, and Terms/Privacy acknowledgement. Recovery requests are non-enumerating. Only validated same-origin internal `next` destinations are accepted, and login's final destination comes from the account resolver rather than client state.
- Onboarding has five focused steps: business/category/contact name; store identity with editable server-checked slug and optional description/logo; +91 WhatsApp-first contact details; optional physical product with INR price; and fixed plan intent. A setup summary precedes the separate payment view.
- Drafts use `beevo.onboarding.draft.v1` in browser local storage for refresh/resume and payment retry. Secure sync is unavailable until Prompt 6; local drafts never prove account, store, slug, payment, or access success.
- Slug advancement waits for a current server availability result. Pending, taken, network-error, and unavailable states preserve values and offer retry where appropriate. Final submission must revalidate every step server-side.
- Payment supports idle/pending, dismissed, failed, verified-success, reconciliation, and unavailable states. Only a matching server-confirmed order/status can grant access. Amount and currency are server-controlled; dismissal/failure preserves the draft and plan.
- Success UI requires explicit confirmation fields. Incomplete successful-looking responses are errors. Callback redirects do not forward reset/verification credentials.
- Prompt 2 historical QA: lint/typecheck passed; unit tests **11/11**; production build generated **50 static pages**; full Playwright **44/44**; auth/onboarding **18/18**; payment **8/8**; disconnected API/callback boundaries **2/2**; axe checked **31 mobile routes and 14 representative desktop routes**; **186 screenshots** captured at 390px, 768px, and 1440px.
- Browser interaction tests use mocked same-origin responses only for UI coverage. Real disconnected handlers return `503 not_configured`; Supabase and Razorpay remain unconnected. Prompt 6 implementation notes are in `PROMPT6_HANDOFF.md`.

## Prompt 3 seller dashboard — current checkpoint

- Implemented **35 dashboard routes and 35 route-level loading files**, with a canonical map in `lib/seller/routes.ts` and detailed handoff in `PROMPT3_HANDOFF.md`.
- Current verification: typecheck and lint passed; unit tests **15/15**; production build passed; full Playwright **54/54**; production dependency audit **0 vulnerabilities**.
- Dashboard QA covers **35/35** routes at 320px, **35 mobile + 7 representative desktop** axe checks, and **105 full-page + 105 viewport** captures at mobile/tablet/desktop. Selected full-size captures were reviewed after the final changes.
- Added regression coverage for incomplete mutation confirmations, bounded discount targets/usage limits, confirmed order-status refresh, and exclusion of local logo URLs from save payloads.
- Seller APIs still return `503 not_configured`; no live seller records, payment, WhatsApp delivery, or entitlement is claimed. Prompt 6 implementation notes remain in `PROMPT6_HANDOFF.md`.

## Prompt 4 customer storefront — current checkpoint

- Implemented seven route types under `/store/[slug]`: store home, collection, product detail, cart, guest checkout, token-based order confirmation, and reference-plus-token tracking. Public store/collection/product pages are Server Components; galleries, cart, forms, and secure lookups are small Client Components.
- Four isolated, clearly labelled showcase previews are available at `clothing-preview`, `jewellery-preview`, `home-preview`, and `beauty-preview`. They use one standard renderer and bounded seller branding, with no public theme picker, production inventory, reviews, discounts, scarcity, or seller-dashboard navigation. All showcase pages are noindex and emit no Product/Offer JSON-LD.
- Showcase products, prices, variants, and imagery are explicitly illustrative. Generated/local AVIF/WebP artwork has reserved dimensions; gallery context is labelled illustrative. Browser prices and cart contents are snapshots only. Unknown shipping always says the seller will confirm it; never display ₹0 or a delivery/payment promise.
- Cart persistence uses `beevo.store-cart.v1.<store-slug>` in local storage. Malformed/cross-store snapshots are ignored, quantity is capped at 99, storage failures roll back, removal supports undo, and carts do not merge between stores.
- Guest checkout validates persistent labels/autofill fields, preserves input after validation/server failure, disables editing while pending, and uses a synchronous double-submit lock plus one idempotency key for an unchanged retry. It sends only product/variant IDs, quantities, and customer details—never browser prices, stock, discounts, shipping, or payment data.
- “Order request saved,” “WhatsApp opened,” “message sent,” and “seller confirmed” are separate states. WhatsApp opening does not prove sending, delivery, or reading. Confirmation requires a validated durable server response and a high-entropy access token; tracking requires both reference and token. Invalid, expired, and not-found lookups share a non-enumerating response and expose no customer PII.
- Prompt 6 must replace the showcase data source and the `503 not_configured` boundaries in `app/api/store/v1/[...path]/route.ts` with server-validated catalogue, durable order, idempotency, token, and event handling. Razorpay remains exclusively for seller subscriptions. See `PROMPT6_HANDOFF.md` for the exact contracts.
- Prompt 4 verification: typecheck and lint passed; unit tests **23/23**; production build passed (**113 static pages generated**); full Playwright suite **64 passed, 4 opt-in capture tests skipped**; storefront browser regressions **10/10**; axe passed all seven route types at **390px and 1440px**; seven routes passed **320px** overflow checks; capture suite **4/4 passed** with **84 full-page PNGs** at 390×844, 768×1024, and 1440×900 across all four previews and seven route types. `npm audit --omit=dev` reports **0 vulnerabilities**.
- Captures and their manifest are in ignored `qa/screenshots/storefront/` (`manifest.json`). Confirmation captures intentionally show the real disconnected error state. Browser-mocked success responses are UI tests only and are not evidence of live orders, inventory, payments, WhatsApp delivery, or seller confirmation.

## Prompt 5 super-admin frontend — current checkpoint

- On branch `arena/fd1c878b-beevoindia` (base `52f0fd4066a464ec7f934610832aef2340db3ef5`), the frontend-only admin boundary is implemented at `/admin/login` and `/admin`, with workspace sections selected by `/admin?section=…`. No other admin page routes, public signup, browser `isAdmin` flag, email-domain inference, self-promotion, or registry promotion/deletion controls were added.
- `lib/admin/**` contains typed session/access/failure contracts, exact-Auth-UUID parsing, safe same-origin destinations, response parsers/validators, no-store client transport, idempotency support, and section metadata. `components/admin/**` contains the responsive login/workspace, semantic tables/mobile cards, filters, detail panels, overview, seller/store operations, subscriptions, separate payment/ledger diagnostics, contacts, email outbox, jobs, webhooks, read-only registry, and audit views.
- Lifecycle, subscription, and job-retry dialogs require current/expected state, mandatory reason, impact warning, final confirmation, pending/duplicate-submit protection, and a shape-checked backend audit result. Success locks further submission. Registry remains read-only. Platform Razorpay subscription receipts and seller-reported customer-order entries are never blended.
- `lib/admin/server.ts` is still an intentional deny-by-default placeholder and `app/api/admin/[...path]/route.ts` still returns real `503 not_configured` no-store responses. Prompt 6 must supply per-request Supabase SSR verified claims, exact-UUID `admin_users` authorization, durable operational services, and audited mutations. The UI does not receive service-role/secret credentials or fake records/metrics.
- Final verification on the production build: typecheck, lint, unit **30/30**, build (**113 static pages** plus dynamic admin routes), dependency audit **0 vulnerabilities**, and full Playwright **68 passed / 4 existing opt-in storefront captures skipped**. Four new admin browser tests use real disconnected routes only and confirm no pre-session admin API calls.
- Real login and configuration-unavailable captures at **390px, 768px, and 1440px** are in ignored `qa/admin/`; `qa/admin/manifest.json` records all six files and the blocked cases. Axe passed those pages at mobile/desktop and reflow passed at all three widths. Allowed-admin/internal-section captures and genuine verified-non-admin/unverified/disabled/registry-outage/failed-action/successful-audited-action tests remain blocked until Prompt 6 services are connected. Do not fill them with mocks or demo data.
- `PROMPT6_HANDOFF.md` section 9 contains the required admin API/authorization contract; `ROUTE_CHECKLIST.md`, `DEPLOYMENT.md`, and `RESEARCH.md` contain the current evidence and release boundaries.
