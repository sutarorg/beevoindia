# Public route implementation checklist

**Acceptance checkpoint:** 20 December 2026 (UTC)  
Status key: **implemented** means the route and its specified sections/interactions exist in code; visual and automated verification is recorded separately. No route is marked complete solely because a file exists.

| Route | Required sections / checks | Implementation | Visual QA | Interaction / SEO QA |
| --- | --- | --- | --- | --- |
| `/` | Approved nine-section home: split hero, flat-lay split, four-step strip, six features, dark showcase, seller workflow, resources, CTA, support footer | Implemented; reference-guided with responsive alignment pass | Captured and reviewed across mobile/tablet/desktop widths | Global suite and axe passed |
| `/about` | Purpose, audience, philosophy, boundaries, image, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/features` | Task-based features and handoff/payment explainer | Implemented | Captured; reviewed | Global suite passed |
| `/how-it-works` | Numbered end-to-end journey and payment distinction | Implemented | Captured; reviewed | Global suite passed |
| `/pricing` | Three plans, identical features, exclusions, renewal/payment FAQ | Implemented | Captured; reviewed | Global suite passed; keyboard-scrollable table passed axe |
| `/use-cases` | Physical-product index and category links | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/clothes` | Unique audience content, catalogue, steps, FAQ, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/jewellery` | Unique audience content, variants/details, steps, FAQ, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/instagram-sellers` | Unique audience content, Instagram handoff, steps, FAQ, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/small-business` | Unique audience content, catalogue/orders, steps, FAQ, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/digital-products` | Permanent redirect; excluded from navigation/sitemap | Implemented as `308` redirect | N/A | Redirect passed; sitemap exclusion passed |
| `/blog` | Editorial index, categories, working search/filter, true metadata | Implemented | Captured; reviewed | Filters and metadata passed; no invented dates |
| `/blog/[slug]` | Six original guides, related guides, article metadata/JSON-LD | Implemented; attribution/date fields omitted pending evidence | Captured; reviewed | Metadata/JSON-LD checks passed; no invented author/date |
| `/faq` | Six grouped accessible accordion sections and links | Implemented | Captured; reviewed | Accordion and keyboard checks passed |
| `/contact` | Labels, real validation, email route, honest integration error | Frontend validation implemented; durable delivery blocked | Captured; reviewed | Validation/not-sent behavior passed; Prompt 6 remains open |
| `/terms` | Numbered legal document, active TOC, support/related links | Review draft implemented | Captured; reviewed | TOC/axe/metadata passed; operator details blocked |
| `/privacy` | Numbered data/privacy document, DPDP phased-commencement note | Review draft implemented | Captured; reviewed | Axe/metadata passed; operator details blocked |
| `/refund-policy` | Numbered subscription/payment boundary and refund guidance | Review draft implemented | Captured; reviewed | Axe/metadata passed; operator details blocked |
| `/acceptable-use` | Numbered seller/platform rules and prohibited content | Review draft implemented | Captured; reviewed | Axe/metadata passed; operator details blocked |
| `/signup`, `/login` | Real CTA destinations with explicit frontend integration state | Frontend boundary implemented; no account backend | Captured; reviewed | Routes/links passed; no credentials or payment success claimed |

## Global acceptance

- [x] **150 screenshots captured:** 25 public routes at mobile 390×844, tablet 768×1024, and desktop 1440×900, with both viewport and full-page JPEGs. Representative visual review was completed across all template types and viewports.
- [x] **320px overflow check passes** on every public route, with one H1 per route.
- [x] Home/header/footer container alignment verified across **1,603 viewport widths** from 320px through 3840px, with zero mismatches or horizontal overflows. Custom thin forest/lime scrollbar styles are included.
- [x] Navigation, CTA destinations, accordions, filters, legal TOC, responsive menu, contact validation, and keyboard operation tested.
- [x] Internal links resolve without dead hash links; legacy digital-products `308` redirect works.
- [x] Sitemap/robots contain only canonical public indexable URLs; auth and legacy routes are excluded.
- [x] Canonical URLs use `https://beevo.in` at the root and no trailing slash on internal routes.
- [x] Rendered canonical, Open Graph, Twitter, and sitemap/robots checks pass. Social images are local 1200×630 WebP derivatives with explicit dimensions and alt text.
- [x] Automated axe checks pass on 25 mobile routes and seven representative desktop templates. This supplements manual accessibility review; it is not a complete accessibility certification.
- [x] `npm run typecheck`, `npm run lint`, `npm test` (**6/6**), and `npm run build` (**30 prerendered pages**) pass.
- [x] `npm audit --omit=dev` reports **0 vulnerabilities** with `sharp@0.35.6`.
- [x] Full rendered Playwright suite passes **16/16**, including screenshot capture.

## Exact verification commands

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm audit --omit=dev
CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npx playwright test
```

The final Playwright run passed all 16 tests. Screenshots are in the ignored `qa/screenshots/` directory. The current axe report is `qa/axe-mobile.json`; the earlier failing diagnostic is retained separately as `qa/axe-mobile-initial.json`.

## Still open before production release

- [ ] Prompt 6 durable contact persistence and transactional email.
- [ ] Verified legal operator identity, addresses, tax/grievance details, and applicable timelines.
- [ ] Verified editorial author/date evidence if attribution or dates are to be displayed.
- [ ] Production Search Console verification, social-preview/Rich Results checks, and field Core Web Vitals measurement.
- [ ] Prompt 2 remains paused and is not part of this acceptance pass.
