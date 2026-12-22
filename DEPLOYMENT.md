# BEEVO frontend release notes

> **Master-repair update (20 December 2026):** additive backend drafts now cover entitlement/RLS, transactional inventory, cookie-scoped order access, webhook header deduplication, and a durable email worker. The current implementation audit is `docs/qa/INITIAL_REPAIR_AUDIT.md`; current local results are typecheck/lint, **46/46 tests**, and an **81-page** production build. The historical frontend-only statements below are retained for context, not as a description of the new backend drafts. Live migrations and provider/browser QA remain release blockers.

**Acceptance checkpoint:** 20 December 2026 (UTC)  
**Scope:** Prompt 1 public marketing frontend, Prompt 2 frontend-only seller account/onboarding/payment experience, Prompt 3 35-route seller-dashboard frontend, and Prompt 4 illustrative customer-storefront frontend. This is not approval to deploy a live account, seller/customer backend, payment, WhatsApp handoff, durable contact, or legal backend.

## Frontend-only boundary

This phase builds the public marketing experience, focused auth/onboarding UI, the Prompt 3 seller dashboard, four clearly illustrative Prompt 4 customer-storefront previews, typed integration boundaries, and explicit unavailable states. It does not implement account creation, verified seller sessions, seller-record persistence, store publishing, durable onboarding persistence, durable catalogue/order/tracking persistence, customer payments, a live WhatsApp handoff, live Razorpay checkout, contact persistence, or transactional email. Those require the Prompt 6 server phase.

The four `/store/*-preview` pages are noindex showcase fixtures using one standard renderer and illustrative local artwork. They are not production catalogue data or seller-owned inventory. Browser cart state is local and store-scoped; it is not a durable order. Real customer order API requests return `503 not_configured`, and no order, payment, WhatsApp message, or seller confirmation is created.

The browser may preserve an onboarding draft locally for refresh/resume and payment retry, but that draft is not a verified account, store, slug reservation, payment, or entitlement. A browser must never send a plan price to a payment endpoint; Prompt 6 must own plan configuration and final amount calculation. Browser callbacks alone cannot activate dashboard access.

See `PROMPT6_HANDOFF.md` for the detailed Supabase, onboarding, Razorpay, and release contracts.

## Prompt 1–2 historical acceptance evidence

The following checks were run against the production build on the local server:

| Check | Command / evidence | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed |
| ESLint | `npm run lint` | Passed |
| Content/unit tests | `npm test` | **11/11 passed** |
| Production build | `npm run build` | Passed; **50 static pages generated** |
| Rendered browser QA | `CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npx playwright test` | **44/44 passed** |
| Auth/onboarding browser QA | `npx playwright test tests/e2e/auth-onboarding.spec.ts` | **18/18 passed** |
| Payment browser QA | `npx playwright test tests/e2e/payment.spec.ts` | **8/8 passed** |
| Disconnected API/callback QA | `npx playwright test tests/e2e/integration-boundaries.spec.ts` | **2/2 passed** |
| Accessibility | Axe tests covering **31 mobile routes and 14 representative desktop routes** | No automated WCAG A/AA violations in the run; manual review is still required for a complete accessibility assessment |
| Responsive interactions | Marketing navigation, auth validation/reveal/cooldown, safe `next`, onboarding Back/refresh/slug retry, payment dismissal/failure/retry | Passed with mocked same-origin test responses where a backend state is needed |
| Small-screen layout | Every rendered route checked at 320px for one H1 and no horizontal overflow | **31/31 routes passed** |
| Metadata and SEO | Canonical/OG/Twitter tags, social-image resolution, sitemap, robots, article JSON-LD | **3/3 metadata tests passed** |
| Visual captures | 31 routes × 3 viewports × viewport/full-page captures | **186 JPEGs** in ignored `qa/screenshots/`; representative mobile, tablet, and desktop visual review completed |
| Social assets | `sharp` metadata check | **11 social WebP assets verified at 1200×630** |
| Dependency audit | `npm audit --omit=dev` | **0 vulnerabilities** after aligning `sharp` to `0.35.6` |

The browser suite also verifies that the legacy `/use-cases/digital-products` route returns `308` to `/use-cases/small-business`, the contact form never reports durable acceptance without a server, and disconnected auth/onboarding/payment handlers return `503 not_configured`.

**Mock versus real evidence:** Playwright interaction tests mock same-origin API and Checkout responses to exercise pending, success, failure, and reconciliation UI. The real handlers are tested separately and remain disconnected. No mocked response is a production integration result.

## Prompt 4 current acceptance evidence

| Check | Result |
| --- | --- |
| TypeScript / ESLint | Passed |
| Unit/content tests | `npm test` — **23/23 passed** |
| Production build | Passed; **113 static pages generated** |
| Full rendered browser QA | **64 passed, 4 opt-in capture tests skipped** |
| Storefront interaction/privacy/axe QA | **10/10 passed**, including seven route types at 390px/1440px |
| Storefront responsive QA | All seven route types passed **320px** reflow; footer anchoring on short pages corrected |
| Storefront visual captures | Opt-in suite **4/4 passed**; **84 full-page PNGs** across four previews × seven route types × three viewports |
| Dependency audit | `npm audit --omit=dev` — **0 vulnerabilities** |

The four previews are `clothing-preview`, `jewellery-preview`, `home-preview`, and `beauty-preview`. Their products and prices are illustrative snapshots, not server-backed offers. Private confirmation/tracking captures use non-production tokens and show the real disconnected error state. Mocked browser success states are UI evidence only; see `ROUTE_CHECKLIST.md` and ignored `qa/screenshots/storefront/manifest.json`.

## Prompt 3 current acceptance evidence

| Check | Result |
| --- | --- |
| TypeScript / ESLint | Passed |
| Unit/content tests | `npm test` — **15/15 passed** |
| Production build | Passed; **35 seller-dashboard routes and 35 loading files** generated |
| Full rendered browser QA | **54/54 passed** against the production build |
| Dashboard route/layout QA | **35/35** routes have one H1 and no 320px overflow |
| Dashboard accessibility | Axe passed **35 mobile + 7 representative desktop** routes; public axe coverage also passed |
| Seller regressions | **4/4 passed** for incomplete confirmations, bounded discounts, order-status refresh, and local-media URL exclusion |
| Dashboard visual captures | **105 full-page + 105 viewport JPEGs** across mobile/tablet/desktop; selected full-size review completed |
| Dependency audit | `npm audit --omit=dev` — **0 vulnerabilities** |

The complete route inventory and implementation boundaries are in `PROMPT3_HANDOFF.md`. Seller APIs still return `503 not_configured`; mocked UI responses are not live Supabase, Razorpay, WhatsApp, or seller-record evidence.

## Verified operator details required before legal release

The following legally relevant operator details are not present in the supplied product brief and must be derived from verified project/configuration records, not guessed:

- legal entity name and principal/registered addresses, where applicable;
- GSTIN or other tax identifier, if applicable;
- nodal/grievance officer name, designation, and contact details, where applicable;
- verified statutory grievance/response timelines and any operator-specific refund/cancellation commitments;
- verified privacy contact and data-protection contact details.

The public support email supplied for the contact integration is `tejassutar.business@gmail.com`. Its use as a general contact route does not verify the additional operator details above. Legal publication should remain blocked until these records are confirmed. The legal pages are review drafts and do not invent these values.

## Release blockers and paused scope

1. **Prompt 6 Supabase authentication, onboarding, and seller APIs:** verified email enforcement, server sessions, seller ownership/RLS, durable seller records/drafts, slug uniqueness, authenticated media storage, and replacement of the disconnected seller handlers remain unimplemented.
2. **Prompt 6 customer storefront backend:** the four showcased stores/products/collections remain fixtures with `serverBacked: false`; `app/api/store/v1/[...path]/route.ts` remains disconnected. Durable server catalogue data, re-pricing, stock/variant authority, shipping, atomic/idempotent order creation, secure confirmation/tracking tokens, event history, and seller/WhatsApp handoff remain unimplemented.
3. **Prompt 6 Razorpay subscriptions:** server-owned order creation, signature verification, webhooks, reconciliation, and entitlement activation remain unimplemented. No live payment or dashboard activation is claimed, and Razorpay must not be used for customer product orders.
4. **Prompt 6 durable contact/email:** `submitContactMessage` currently returns `not_configured`; the form explicitly says the message has not been sent and offers an email alternative. Durable persistence and transactional email remain unimplemented.
4. **Verified legal operator details:** the fields above must be confirmed before legal publication. Do not infer them from the support email or from a Drive filename/metadata.
5. **Editorial evidence:** no verified BEEVO article author or publication/update date was supplied. Dates and author attribution are intentionally omitted from guide cards, bylines, Open Graph/JSON-LD, and sitemap timestamps. Supply editorial evidence before adding them.
6. **Production-only verification:** Search Console verification, production social-preview/Rich Results checks, and 75th-percentile Core Web Vitals field measurements remain deployment tasks. Local rendered tests do not prove production indexing or field performance.

Prompt 2 and Prompt 3 frontends are complete for this phase, but they are not live account, seller-backend, or payment deployments.

## Indian legal research status

Research reference date: 20 December 2026. The Consumer Protection Act, 2019 and Consumer Protection (E-Commerce) Rules, 2020 were checked against primary/official sources. Applicability depends on the verified operating model; BEEVO presents itself as an independent-store SaaS provider, not a marketplace.

The DPDP Act and Rules use phased commencement. The Gazette notification dated 13 November 2025 provides initial provisions on publication, Consent Manager provisions after one year, and the remaining listed provisions after eighteen months. The PIB release dated 14 November 2026 confirms the Consent Manager registration phase began 13 November 2026 and states that other key provisions are scheduled for 13 May 2027. Do not describe every DPDP obligation as already operative on the reference date. Recheck the official MeitY/Gazette materials at release.

## Search Console and analytics

At deployment, verify `https://beevo.in` in Google Search Console using the provider's current DNS or file-verification method. Keep the verification token in the secure environment-variable/deployment interface; never commit credentials. Submit `https://beevo.in/sitemap.xml` after the canonical site is live and inspect representative pages with URL Inspection and the Rich Results Test.

No analytics script is enabled in this frontend phase. If analytics is added later, load it only after an explicit visitor choice, document the data collected and retention, provide a way to withdraw consent, and link the privacy policy. Do not use consent banners to hide necessary support or legal information.

## Performance and accessibility acceptance budgets

Target the Core Web Vitals guidance at the 75th percentile: LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1. These are measurement goals, not guarantees for every network. Use locally hosted fonts, optimised images with reserved dimensions, limited client JavaScript, and no third-party scripts by default. Test 320px and 390px layouts, keyboard focus, contrast, reduced motion, and all interactive controls. The automated axe run supplements rather than replaces manual accessibility testing.

## Screenshot and test artifacts

Store local QA screenshots outside the public asset directory or under an ignored QA directory. The route checklist records the exact commands and outcomes; do not claim a check passed without evidence.

The sandbox browser could not use the default Playwright CDN download. The successful local command used the packaged browser at `/tmp/chromium` with `LD_LIBRARY_PATH=/tmp/al2023/lib`; `/tmp` is nonpersistent, so another environment must provide its own browser/libraries or configure `CHROMIUM_PATH` accordingly. QA artifacts under `qa/` are ignored and should not be committed.

## Release decision

The current public and focused frontend acceptance checks are green. **Production release remains blocked by Prompt 6 Supabase/Razorpay integration, durable contact/email, and verified legal operator details.** Do not describe account creation, Razorpay checkout, customer-order payment collection, durable contact delivery, or seller dashboard activation as live capabilities.

## Prompt 5 admin release boundary

The Prompt 5 admin frontend is implemented as a deny-by-default boundary with `/admin/login` and `/admin`, typed operational views, responsive accessible states, and confirmed-intervention dialogs. It is **not a live super-admin deployment**. The server resolver and catch-all API remain disconnected until Prompt 6 supplies verified Supabase Auth identity, exact-UUID `admin_users` authorization, durable operational services, and audited mutations.

Real disconnected-state checks pass at 390px, 768px, and 1440px, but allowed-admin/internal-section screenshots and genuine authorization/mutation acceptance tests remain blocked. Do not use demo records, fake metrics, mock webhooks, client-side admin flags, or self-provisioning to bypass that boundary. See `PROMPT6_HANDOFF.md` section 9 and ignored `qa/admin/manifest.json` for the exact evidence and open cases.

## Operational completion branch — deployment hold

Read `docs/operations/JOBS_AND_SCHEDULING.md` and `docs/operations/INVENTORY_LIFECYCLE.md` before using this branch. The proposed Vercel Schedules configuration contains a production-activatable inventory schedule: **do not deploy it to production** until the new migrations are reviewed, tested under real concurrent PostgreSQL transactions, backed up and authorized. No external schedule or provider connection was verified in this pass. The scheduler uses a new independent server-only `CRON_SECRET`; the existing optional `EMAIL_WORKER_SECRET` is still accepted by the email endpoint. Email scheduling remains intentionally absent pending the 24-hour Resend idempotency-window repair and actual staging tests. This notice supersedes earlier suggestions that code alone establishes an operational worker.
