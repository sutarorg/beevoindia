# Route implementation and QA checklist

**Acceptance checkpoint:** 20 December 2026 (UTC)  
**Scope:** Prompt 1 public marketing routes, Prompt 2 frontend-only seller account/onboarding/payment routes, and the Prompt 3 35-route seller dashboard frontend.
**Status key:** **implemented** means the route and specified interactions exist in code. Visual and automated verification are recorded separately. No route is marked complete solely because a file exists.

| Route | Required sections / checks | Implementation | Visual QA | Interaction / SEO QA |
| --- | --- | --- | --- | --- |
| `/` | Approved nine-section home: split hero, flat-lay split, four-step strip, six features, dark showcase, seller workflow, resources, CTA, support footer | Implemented; reference-guided with responsive alignment pass | Captured and reviewed across mobile/tablet/desktop widths | Global suite and axe passed |
| `/about` | Purpose, audience, philosophy, boundaries, image, CTA | Implemented | Captured; reviewed | Global suite passed |
| `/features` | Task-based features and handoff/payment explainer | Implemented | Captured; reviewed | Global suite passed |
| `/how-it-works` | Numbered end-to-end journey and payment distinction | Implemented | Captured; reviewed | Global suite passed |
| `/pricing` | Three fixed terms, identical features, exclusions, renewal/payment FAQ | Implemented | Captured; reviewed | Global suite passed; keyboard-scrollable table passed axe |
| `/use-cases` | Physical-product index and category links | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/clothes` | Unique audience content, catalogue, sizing, stock and WhatsApp ordering | Implemented | Captured; reviewed | Global suite passed |
| `/use-cases/jewellery` | Unique audience content, variants/details, care/details and WhatsApp ordering | Implemented | Captured; reviewed | Global suite passed |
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
| `/signup` | Email + one password + Terms/Privacy acknowledgement; transparent ₹299 starting price; verification handoff | Frontend boundary implemented; no real account backend | Captured at 390px, 768px, and 1440px | Validation, password reveal criteria, pending/duplicate-submit, and confirmed handoff tests passed; real API returns `503 not_configured` |
| `/login` | Email/password, password reveal, recovery link, safe `next`, server/account resolver destination | Frontend boundary implemented; no real session backend | Captured at all three viewports | Validation, reveal, safe external-`next` rejection, resolver destination, and loading tests passed; real API returns `503 not_configured` |
| `/forgot-password` | Non-enumerating recovery request, inline validation, pending state, resend cooldown | Implemented; no email delivery claimed | Captured at all three viewports | Generic-copy/cooldown tests passed; incomplete success responses are rejected; real API returns `503 not_configured` |
| `/reset-password` | Recovery loading, valid/invalid/expired/missing/unavailable states, new-password validation and confirmation | Implemented; no password change without server confirmation | Expired state captured at all three viewports | Valid, mismatch, expired, and incomplete-response tests passed; real status API returns `503 not_configured` |
| `/verify-email` | Pending/already-verified/invalid/expired/missing/unavailable states, resend cooldown, safe destination | Implemented; no delivery/read/verified claim without confirmation | Missing-link state captured at all three viewports | Pending, verified, resend, and incomplete-response tests passed; real status API returns `503 not_configured` |
| `/auth/callback` | Safe auth callback redirect without exposing credentials | Placeholder redirect implemented; Prompt 6 must perform PKCE exchange server-side | N/A (redirect) | Verification/recovery callback tests passed; tokens are not forwarded and external `next` is rejected |
| `/onboarding` | Five focused steps, required business fields, editable server-checked slug, optional logo/description, +91 WhatsApp contact, optional INR product, fixed plan intent, summary | Frontend wizard implemented; browser draft only until Prompt 6 | Initial step captured at all three viewports | Validation, Back/refresh resume, skipped product, plan review, slug pending/taken/network/retry tests passed with mocked same-origin APIs; real draft/slug APIs return `503 not_configured` |
| `/onboarding/payment` | Separate plan review and pending, dismissed, failed, verified-success, reconciliation, and unavailable states | Frontend payment state machine implemented; no live Razorpay connection | Empty/plan-missing state captured at all three viewports | Eight browser tests passed with mocked Checkout/API responses; real order/status/verify APIs return `503 not_configured` |
| `/dashboard` and 34 sibling seller routes | Responsive seller navigation, orders, products, categories/discounts, store, insights, account/security/notifications, subscription, explicit states and owner-only preview UI | Prompt 3 frontend implemented; seller APIs disconnected | 105 dashboard full-page + 105 viewport captures; selected full-size review completed | 35/35 H1/320px checks; dashboard axe and interaction regressions passed; real protected data remains Prompt 6 scope |

## Prompt 1–2 historical acceptance

- [x] **186 screenshots captured:** 31 rendered routes at mobile 390×844, tablet 768×1024, and desktop 1440×900, with both viewport and full-page JPEGs. Representative visual review covered the marketing templates and the new auth, onboarding, payment, recovery, verification, and dashboard captures.
- [x] **320px overflow check passes** on all 31 rendered routes, with one H1 per route.
- [x] Prompt 1 home/header/footer container alignment remains verified across **1,603 viewport widths** from 320px through 3840px, with zero mismatches or horizontal overflows. This historical alignment audit is separate from the new focused-route checks.
- [x] Navigation, CTA destinations, accordions, filters, legal TOC, responsive menu, contact validation, keyboard operation, auth validation/reveal/cooldown, onboarding Back/refresh, slug retry, and payment dismissal/failure/retry behavior tested.
- [x] Internal links resolve without dead hash links; legacy digital-products `308` redirect works. Focused-route links are included in the link check.
- [x] Sitemap/robots contain only canonical public indexable URLs; auth, onboarding, dashboard, callback, and API routes are excluded/disallowed.
- [x] Canonical URLs use `https://beevo.in` at the root and no trailing slash on internal routes.
- [x] Rendered canonical, Open Graph, Twitter, and sitemap/robots checks pass. Social images are local 1200×630 WebP derivatives with explicit dimensions and alt text.
- [x] Automated axe checks pass on **31 mobile routes and 14 representative desktop routes**. This supplements manual accessibility review; it is not a complete accessibility certification.
- [x] `npm run typecheck`, `npm run lint`, `npm test` (**11/11**), and `npm run build` (**50 static pages generated**) pass.
- [x] `npm audit --omit=dev` reports **0 vulnerabilities** with `sharp@0.35.6`.
- [x] Full rendered Playwright suite passes **44/44**, including screenshot capture.

## Exact verification commands

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm audit --omit=dev
CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npx playwright test
```

The full Playwright run passed all 44 tests. The focused suites also passed independently: auth/onboarding **18/18**, payment **8/8**, and disconnected API/callback boundaries **2/2**. Screenshots are in the ignored `qa/screenshots/` directory. The current axe report is `qa/axe-mobile.json`; the earlier failing diagnostic is retained separately as `qa/axe-mobile-initial.json`.

**Test-data boundary:** browser interaction tests use mocked same-origin API/Checkout responses to exercise UI states. Separate tests exercise the real disconnected handlers and confirm `503 not_configured`. No test result is evidence of a live Supabase or Razorpay integration.

## Prompt 4 storefront acceptance

| Route type | Required behavior | Implementation / visual QA | Interaction / privacy / SEO QA |
| --- | --- | --- | --- |
| `/store/[slug]` | Clearly illustrative store catalogue, bounded brand header, product count/collections, no seller-dashboard chrome | Four labelled previews implemented with shared responsive renderer; full-page captures at all three viewports | Isolated store chrome and navigation passed; noindex/no Product JSON-LD passed |
| `/store/[slug]/collection/[collectionSlug]` | Typed collection filtering and product grid | Fourteen fixture collections across four previews; responsive catalogue and captures passed | Route metadata, links, and 320px reflow passed; fixtures remain illustrative and noindex |
| `/store/[slug]/product/[productSlug]` | Gallery, thumbnail controls, variants, details, quantity, store-scoped cart | Twelve fixture products and distinct local artwork; gallery/captures reviewed | Variants/gallery/cart persistence passed; axe and 320px checks passed; illustrative offers emit no JSON-LD |
| `/store/[slug]/cart` | Persistent isolated cart, line totals, quantity editing, removal/undo | Implemented with local `beevo.store-cart.v1.<store-slug>` snapshots and captured states | Store isolation, refresh persistence, reversible removal, and axe passed |
| `/store/[slug]/checkout` | Validated guest fields, preserved errors/input, pending lock, honest unavailable response | Implemented; disconnected confirmation/error state captured | Validation, idempotency, duplicate-submit prevention, input preservation, noindex, and axe passed |
| `/store/[slug]/order/[token]` | Private confirmation with reference + high-entropy token and explicit event semantics | Implemented as a private Client Component; real disconnected failure captured | Noindex/private data rules passed; mocked states distinguished saved/opened/sent/confirmed; no live order exists |
| `/store/[slug]/track` | Private lookup requiring reference and token, non-enumerating failure | Implemented; disconnected failure captured | Invalid/expired/missing credentials share one response; noindex and axe passed |

- Prompt 4 checks: typecheck/lint passed; **23/23 unit tests**; production build passed (**113 static pages**); full Playwright **64 passed + 4 opt-in captures skipped**; storefront regressions **10/10**; opt-in storefront captures **4/4**, producing **84 PNGs** (four previews × seven route types × three viewports).
- Axe passed all seven storefront route types at **390px and 1440px**. All seven route types passed **320px** horizontal-overflow checks. The short-page flex-footer correction and cart accessible-name correction are included in the final build.
- Captures are in ignored `qa/screenshots/storefront/`; `manifest.json` lists the exact files. Confirmation screenshots deliberately capture an honest disconnected error, not a simulated receipt.
- Prompt 6 must replace showcase fixtures and disconnected handlers with durable catalogue/order/tracking backends. No mocked response is live evidence; see `PROMPT6_HANDOFF.md`.

## Still open before production release

- [ ] Prompt 6 Supabase authentication, verified-email enforcement, durable onboarding/draft persistence, slug uniqueness, and logo storage.
- [ ] Prompt 6 Razorpay server-owned orders, signature verification, webhooks, reconciliation, and entitlement activation.
- [ ] Prompt 6 durable contact persistence and transactional email.
- [ ] Verified legal operator identity, addresses, tax/grievance details, and applicable timelines.
- [ ] Verified editorial author/date evidence if attribution or dates are to be displayed.
- [ ] Production Search Console verification, social-preview/Rich Results checks, and field Core Web Vitals measurement.
- [ ] Optional Drive reference re-inspection if the Drive connector is enabled; no new visual claim is made from the unavailable reference.

Prompt 2's frontend is implemented for this phase. It is not a live account or payment deployment; see `PROMPT6_HANDOFF.md` for the integration contract and release checklist.

## Prompt 3 current acceptance

- **35 dashboard routes and 35 loading files** are implemented; the canonical inventory and API map are in `lib/seller/routes.ts`, with the complete route table in `PROMPT3_HANDOFF.md`.
- Current production-build QA passed: typecheck, lint, unit **15/15**, full Playwright **54/54**, and `npm audit --omit=dev` **0 vulnerabilities**.
- Dashboard-specific checks: **35/35** routes have one H1 and no 320px overflow; axe passed **35 mobile + 7 representative desktop** routes; **105 full-page + 105 viewport** captures were reviewed at mobile/tablet/desktop.
- Four focused seller regressions passed for incomplete confirmations, bounded discounts, order-transition refresh, and local-media URL exclusion.
- Seller handlers remain `503 not_configured`; no live seller backend, payment, or entitlement is claimed. See `PROMPT3_HANDOFF.md` for implementation and Prompt 6 boundaries.

## Prompt 5 super-admin frontend

| Route / area | Implementation | Real evidence available now | Blocked acceptance |
| --- | --- | --- | --- |
| `/admin/login` | Responsive restricted login, labelled fields, password reveal, safe `next`, generic non-enumerating failures, explicit disconnected-service state | Captured at 390px, 768px, and 1440px; no pre-session admin API requests; real disconnected login test and axe passed | Genuine verified/non-admin/unverified/disabled login outcomes require Prompt 6 Auth and registry services |
| `/admin` | Server access boundary, distinct deny-by-default states, server-issued session contract, responsive section shell | Configuration-unavailable state captured at all three widths; no operational API request is made without an allowed session | Unauthenticated redirect and allowed-admin workspace require a real server resolver/session |
| `?section=overview` | Real aggregate metrics, degraded-source messaging, recent activity, separate payment totals | Typed parser and empty/error states implemented; no records or metrics are fabricated | Allowed-admin overview capture and genuine aggregate verification |
| `?section=sellers` | Seller/store table, filters, detail panel, confirmed lifecycle dialog | Typed resource/mutation boundaries and validation tests; no demo seller records | Genuine seller records, failed-action and successful-audited-action tests |
| `?section=subscriptions` | Subscription table, detail panel, access-only intervention dialog | Reason/impact/confirmation/pending contracts implemented | Genuine subscription state, payment distinction, and audited interventions |
| `?section=payments` | Separate platform Razorpay and seller-reported order ledgers | Separate typed endpoints and explicit labels; no blended totals | Genuine receipts/ledger data and reconciliation states |
| `?section=contacts` | Support table, filters, text-safe detail panel | Typed resource and explicit empty/error states | Genuine contact records and delivery outcomes |
| `?section=email` | Outbox table and sanitized delivery detail | Typed resource; no message bodies or provider secrets | Genuine outbox/retry states |
| `?section=jobs` | Job table, sanitized detail, safe retry dialog | Current-state/reason/confirmation/idempotency contracts implemented | Genuine failed-job retry and audit acceptance |
| `?section=webhooks` | Sanitized event and reconciliation diagnostics | Read-only typed view; no raw payload or demo webhook | Genuine webhook outage/reconciliation states |
| `?section=registry` | Read-only exact-UUID registry view | No promotion, deletion, signup, or self-provisioning controls | Genuine registry entries/outage and controlled bootstrap procedure |
| `?section=audit` | Actor/action/target/reason/state/correlation detail view | Typed audit parser and explicit empty/error states | Genuine successful and failed audited-action entries |

**Prompt 5 QA:** typecheck, lint, unit **30/30**, production build, and full Playwright **68 passed / 4 existing opt-in captures skipped** pass. Four new admin browser tests use real disconnected routes only. Real login/configuration-error PNGs and `manifest.json` are in ignored `qa/admin/`; internal-section and genuine authorization/mutation captures remain blocked rather than filled with mocks or demo data.
