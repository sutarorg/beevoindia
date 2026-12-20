# BEEVO frontend release notes

**Acceptance checkpoint:** 20 December 2026 (UTC)  
**Scope:** public marketing frontend and its rendered QA. This is not approval to deploy the account, payment, contact, or legal backend.

## Frontend-only boundary

This phase builds the public marketing experience and typed integration boundaries. It does not implement account creation, store publishing, order processing, customer payments, Razorpay checkout, contact persistence, or transactional email. Those require the later server phase. A browser must never send a plan price to a payment endpoint; Prompt 6 must own plan configuration and final amount calculation.

## Current acceptance evidence

The following checks were run against the production build on the local server:

| Check | Command / evidence | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Passed |
| ESLint | `npm run lint` | Passed |
| Content/unit tests | `npm test` | **6/6 passed** |
| Production build | `npm run build` | Passed; **30 prerendered pages** |
| Rendered browser QA | `CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib npx playwright test` | **16/16 passed** |
| Accessibility | Two axe tests covering 25 mobile routes and seven representative desktop templates | No automated WCAG A/AA violations in the run; manual review is still required for a complete accessibility assessment |
| Responsive interactions | Mobile/desktop navigation, Resources dropdown, Escape/focus return, skip link, FAQ, blog filters, contact validation, legal TOC, internal links | Passed |
| Small-screen layout | Every public route checked at 320px for one H1 and no horizontal overflow | Passed |
| Metadata and SEO | Canonical/OG/Twitter tags, social-image resolution, sitemap, robots, article JSON-LD | **3/3 metadata tests passed** |
| Visual captures | 25 routes × 3 viewports × viewport/full-page captures | **150 JPEGs** in ignored `qa/screenshots/`; representative mobile, tablet, and desktop visual review completed |
| Social assets | `sharp` metadata check | **11 social WebP assets verified at 1200×630** |
| Dependency audit | `npm audit --omit=dev` | **0 vulnerabilities** after aligning `sharp` to `0.35.6` |

The browser suite also verifies that the legacy `/use-cases/digital-products` route returns `308` to `/use-cases/small-business`, and that the contact form never reports durable acceptance without a server.

## Verified operator details required before legal release

The following legally relevant operator details are not present in the supplied product brief and must be derived from verified project/configuration records, not guessed:

- legal entity name and principal/registered addresses, where applicable;
- GSTIN or other tax identifier, if applicable;
- nodal/grievance officer name, designation, and contact details, where applicable;
- verified statutory grievance/response timelines and any operator-specific refund/cancellation commitments;
- verified privacy contact and data-protection contact details.

The public support email supplied for the contact integration is `tejassutar.business@gmail.com`. Its use as a general contact route does not verify the additional operator details above. Legal publication should remain blocked until these records are confirmed. The legal pages are review drafts and do not invent these values.

## Release blockers and paused scope

1. **Prompt 6 durable contact/email:** `submitContactMessage` currently returns `not_configured`; the form explicitly says the message has not been sent and offers an email alternative. Durable persistence, transactional email, account eligibility, and server-owned plan/payment configuration remain unimplemented.
2. **Verified legal operator details:** the fields above must be confirmed before legal publication. Do not infer them from the support email or from a Drive filename/metadata.
3. **Editorial evidence:** no verified BEEVO article author or publication/update date was supplied. Dates and author attribution are intentionally omitted from guide cards, bylines, Open Graph/JSON-LD, and sitemap timestamps. Supply editorial evidence before adding them.
4. **Prompt 2 remains paused.** It is not part of this acceptance pass and was not worked on.
5. **Production-only verification:** Search Console verification, production social-preview/Rich Results checks, and 75th-percentile Core Web Vitals field measurements remain deployment tasks. Local rendered tests do not prove production indexing or field performance.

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

The current public frontend acceptance checks are green. **Production release remains blocked by Prompt 6 durable contact/email and verified legal operator details.** Do not describe account creation, Razorpay checkout, customer-order payment collection, or durable contact delivery as live capabilities.
