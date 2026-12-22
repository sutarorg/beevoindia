# Prompt 6 integration handoff

**Date:** 20 December 2026 (UTC)

**Current phase:** Prompt 6 backend, seller, storefront, private-media, and admin implementation drafts, on top of the seller account, onboarding, subscription-payment, 35-route seller dashboard, and illustrative storefront previews.

**Integration status:** Supabase, Razorpay, R2, and Resend are not connected to live services in this workspace. The same-origin handlers now contain draft implementations and explicit unavailable/error states; they are not evidence that a real account, email, store, slug, seller record, customer order, payment, WhatsApp message, or entitlement has been created.

**Current verification checkpoint (20 December 2026 UTC):** `npm run typecheck`, `npm run lint`, and `npm test` pass (**46/46**). `npm run build` passes with **81 pages** plus dynamic routes. The disposable PGlite/Auth-stub migration fixture passes within the unit suite, including entitlement, inventory, webhook uniqueness, order sessions, and durable email claims. No live Supabase/PostgREST/RLS, Razorpay, R2, Resend, deployment, or provider verification has occurred; **release remains NOT READY**. See `docs/qa/INITIAL_REPAIR_AUDIT.md` for the current repair audit.

The detailed requirements and historical QA below are retained for context. Current implementation notes are:

- Migrations `20261221000000` through `20261221000009` are additive drafts. `000005` adds service-role-only audited admin recovery; `000006`–`000009` add the master entitlement, inventory, order-session, and durable-worker repairs. None is live-applied.
- Customer checkout stores only a blinded legacy token hash. The server derives a replay-stable legacy token from the required `STORE_TOKEN_PEPPER`, store ID, and idempotency key; new checkout responses do not return it. New confirmation/tracking use a random HttpOnly, store-scoped, one-hour cookie session. Older raw-token links use the one-time `/orders/exchange` endpoint and are removed from the browser address bar after successful exchange.
- Admin recovery is available at `GET /api/admin/subscription-orders` and `PATCH /api/admin/subscription-orders/:id/reconcile`. The route verifies the admin session and fetches Razorpay data; the database function enforces provider/order consistency, optimistic versions, idempotency, and audit persistence. A paid order without a payment ID remains in reconciliation.
- Live provider/database compatibility, secret rotation, RLS/grants, webhook behavior, and all real success/error/retry paths remain release blockers.

## 1. Non-negotiable product boundaries

- One verified seller account owns exactly one independent physical-product store.
- Email verification is required before onboarding and protected seller/admin access. Prompt 6 must enforce this on the server, not merely in browser copy.
- Signup collects only email, one password, and Terms/Privacy acknowledgement. Do not add social-login requirements, password confirmation, business details, or a forced newsletter.
- There is no free plan or trial. The fixed terms are:

| Plan id | Term | INR amount | Razorpay amount (paise) |
| --- | --- | ---: | ---: |
| `month` | 1 month | ₹299 | 29900 |
| `quarter` | 3 months | ₹799 | 79900 |
| `year` | 12 months | ₹2,499 | 249900 |

- Every plan has identical features. Renewal is manual; do not describe automatic recurring billing.
- Razorpay is only for BEEVO seller subscriptions. It must never be used for seller-customer product checkout.
- The browser sends only a plan id when creating a subscription order. The server owns the plan lookup, amount, currency, order creation, signature verification, payment status, and entitlement.
- A browser callback is never proof of payment or access. Dashboard activation requires a confirmed server result.
- Customer stores sell physical products through guest order requests. Prompt 6 must re-price products, variants, quantities, discounts, and shipping on the server. Browser snapshots, prices, stock, and totals are never authoritative.
- Customer product orders never use Razorpay or any customer payment collection in this scope. Razorpay is only for the fixed seller subscriptions above.
- “Order request saved,” “WhatsApp opened,” “message sent,” and “seller confirmed” are separate states. Opening WhatsApp cannot claim a message was sent, delivered, or read. Order/tracking responses must never disclose customer PII or permit enumeration.

## 2. Frontend files and contracts

| Area | Files | Current responsibility |
| --- | --- | --- |
| Typed contracts | `lib/auth/contracts.ts` | Auth, onboarding draft, slug, order, callback, payment-status, and failure-code types. |
| Safe navigation | `lib/auth/safe-next.ts`, `lib/auth/ui.ts` | Same-origin internal `next` validation and error-focus helpers. |
| Validation and drafts | `lib/auth/validation.ts`, `lib/auth/draft.ts` | Field validation, slug/phone/INR rules, browser draft persistence, and verification-email handoff storage. |
| Auth integration | `lib/integrations/account.ts`, `lib/integrations/http.ts` | Same-origin JSON requests with `credentials: "same-origin"`; no credentials in URLs. |
| Onboarding integration | `lib/integrations/onboarding.ts` | Draft, slug, setup submission, order, verification, and status boundaries. |
| Checkout adapter | `lib/integrations/razorpay.ts` | Opens Checkout only when the official `window.Razorpay` adapter is supplied; never handles a secret. |
| UI | `components/auth/`, `components/onboarding/` | Accessible forms, five-step wizard, summary, and separate payment states. |
| Same-origin handlers | `app/api/auth/**`, `app/api/onboarding/**`, `app/api/seller/**`, `app/api/store/v1/**`, `app/auth/callback/route.ts` | Explicit unavailable responses and safe callback redirects until Prompt 6 replaces them. |
| Store contracts | `lib/store/contracts.ts`, `lib/store/showcase.ts`, `lib/store/validation.ts` | Typed store/product/cart/order models, explicitly non-server-backed fixtures, and shared validation. |
| Store browser integration | `lib/store/cart.ts`, `lib/store/client.ts`, `lib/store/format.ts`, `lib/store/structured-data.ts` | Store-scoped local cart, same-origin JSON transport, INR formatting, and conservative JSON-LD rules. |
| Store UI | `components/store/`, `app/store/**`, `app/store.css` | Seven route types, shared catalogue/gallery/variant renderer, guest checkout, private confirmation/tracking, and responsive presentation. |
| Seller dashboard | `lib/seller/**`, `components/dashboard/**`, `app/dashboard/**` | Typed seller contracts, same-origin transport, 35 routes/loading states, responsive seller workspace, and explicit unavailable states; see `PROMPT3_HANDOFF.md`. |

The frontend requires explicit success fields before displaying confirmation. Incomplete successful-looking responses are treated as errors. Login uses the account resolver's destination; a client-supplied `next` is only a request hint and is never the final fallback.

## 3. Supabase work for Prompt 6

1. Add the official Supabase SSR/client dependencies in the server phase. Keep service-role credentials and secrets in the deployment secret manager; never commit them or place them in browser code.
2. Create a per-request server client with cookie handling compatible with Next.js 16 App Router. Refresh optimistic session state in Next.js 16 Proxy where appropriate. Server Components cannot write cookies; use Route Handlers or Server Actions for cookie writes.
3. Use verified server-side user/claims APIs rather than trusting a browser-provided session. Apply row-level security and explicit authorization checks so one account cannot create or read another seller's store.
4. Enforce verified email before onboarding, dashboard, and admin operations. The current public preview can collect a browser-only draft, but it must not be represented as verified onboarding or protected access.
5. Implement signup with the existing email/password/consent contract. Return `verificationRequired: true` only after the account is actually created and verification is required.
6. Implement login through an account resolver that chooses verification, onboarding, renewal, or dashboard from server/account state. Return a safe internal destination. Do not trust client-supplied state as the final destination.
7. Implement recovery without account enumeration. Return the same generic response for unknown and known emails, apply server-side rate limiting/cooldowns, and use PKCE recovery flow with exact production redirect allowlists.
8. Implement verification status and resend with server-side cooldowns. A send request must not claim delivery, reading, or verification. Return `already_verified` only after server confirmation.
9. Replace the callback placeholder with server-side code/token exchange. Never log or forward `code`, `token_hash`, recovery tokens, or other credentials. Redirect only after the exchange and account state are confirmed; sanitize `next` again on the server.
10. Configure the production Site URL and exact redirect allowlist, plus the preview URL wildcard required by the hosting environment. Recheck the current Supabase documentation at implementation time.

## 4. Onboarding and store contracts

| Endpoint | Prompt 6 required behavior |
| --- | --- |
| `GET /api/onboarding/draft` | Authenticate the verified seller and return only that seller's durable draft. Return an explicit unavailable response if no durable service is available. |
| `PUT /api/onboarding/draft` | Validate the authenticated seller and draft; persist atomically with a version/updated timestamp. Do not overwrite a newer server draft with stale browser state. |
| `GET /api/onboarding/slug?slug=...` | Check uniqueness with the same database constraints used at final submission. Return `available` only after a real check; return `slug_taken` or an explicit error otherwise. |
| `POST /api/onboarding/submit` | Reauthenticate, require verified email, validate every step server-side, enforce one-store ownership and slug uniqueness, and return `accepted: true` only after durable acceptance. Plan selection is intent only. |
| Logo handling | Validate MIME type and size on the server, upload to authenticated storage, and return a confirmed storage result. The browser's local data URL is only a draft preview, not a published logo. |

The browser currently keeps a local draft for refresh/resume and payment retry. Prompt 6 must define reconciliation between that local draft and the durable draft, including timestamps/versioning and a safe conflict path. Never silently discard a newer server draft.

Server-side validation must cover business name, physical-product category, contact name, store display name/slug, optional description/logo, +91 WhatsApp number, optional business email/phone, optional physical product and INR price, and plan intent. A skipped product is valid only when all product fields are blank. Recheck slug availability at final submission because a check can become stale.

## 5. Razorpay work for Prompt 6

1. Load the official Checkout adapter only in the integrated frontend phase. Do not hardcode a key or secret. The existing adapter expects a server-provided publishable key and order data.
2. `POST /api/onboarding/payment/order` must authenticate the seller, require an accepted setup, look up the plan on the server, and create the Razorpay order with the fixed paise amount and `INR` currency. Return the order id, publishable key, server amount/currency, and description needed by Checkout.
3. Reject malformed or mismatched order responses before opening Checkout. The frontend already checks the order id, positive integer amount, `INR` currency, and checkout order id.
4. `POST /api/onboarding/payment/verify` must verify the Razorpay signature server-side, fetch/confirm the payment and order status, and ensure the order belongs to the authenticated seller and matches the selected plan. Return `verified` with an active entitlement only after that confirmation.
5. `GET /api/onboarding/payment/status?orderId=...` must authorize access to the order and return a status whose `orderId` matches the request. The frontend puts mismatched or incomplete responses into reconciliation rather than granting access.
6. Configure signed webhooks for asynchronous payment confirmation. Use idempotent webhook/API reconciliation and do not create a duplicate order or charge while status is unknown.
7. Preserve the store draft and selected plan on dismissal, failure, pending, unavailable Checkout, and reconciliation. Cancellation never grants access. Manual renewal remains a separate server workflow.

## 6. Prompt 4 customer-store backend contract

The four existing `/store/*-preview` pages are deliberately labelled illustrative fixtures with `serverBacked: false`; do not deploy them as real stores or index them. Prompt 6 must supply authenticated seller-owned physical-product stores and a production public catalogue using the same seven route types. Public catalogue pages may be server-rendered, but private confirmation/tracking routes must remain `noindex, nofollow` and must not expose customer metadata or Product/Offer JSON-LD.

Without the required server configuration, customer handlers return `503 not_configured` with `Cache-Control: no-store`. The configured handlers are still drafts until live migration/provider QA passes. Use database constraints and idempotency—not local storage—as the durable source of truth.

| Endpoint | Prompt 6 required behavior |
| --- | --- |
| `GET /api/store/v1/stores/:slug/products/:productId` | Return the active public product, its variants, and server-owned INR prices/availability. Invalid, inactive, or missing records must not reveal draft/private seller data. |
| `POST /api/store/v1/stores/:slug/checkout-intents` | Guest request with `{ items: [{ productId, variantId, quantity }], customer }` and `Idempotency-Key`. Validate every field server-side; ignore browser prices/totals/shipping/payment fields; re-price authoritative product/variant/quantity data; atomically persist the order, reservation, ledger, and `request_saved` event. Return only a sanitized `PublicOrder` and optional handoff URL; set a secure cookie session. Atomic idempotency returns the original order without a duplicate. |
| `POST /api/store/v1/stores/:slug/orders/confirmation` | Accept `{ reference }` only and authorize the matching store/reference/hashed cookie session. Reject `accessToken` in this normal lookup. Invalid, expired, unauthorized, and not-found outcomes share the generic non-enumerating response. |
| `POST /api/store/v1/stores/:slug/orders/:reference/track` | Accept `{ reference }` only, authorize the same cookie scope, and return only public order/event state. Rate-limit lookup attempts; never accept a bearer token in this normal lookup. |
| `POST /api/store/v1/stores/:slug/orders/exchange` | Legacy compatibility only: accept `{ reference, accessToken }`, atomically consume the original token once, return a sanitized order, and set a new cookie session. Do not use this endpoint for new checkout. |
| `POST /api/jobs/email-outbox` | Server scheduler only. Require the `x-email-worker-key` secret header; claim a bounded outbox batch, send with stable provider idempotency, and return counts/safe state only. Never accept a recipient or message body. |
| WhatsApp handoff | Generate only a server-issued `https://wa.me/<seller-number>` URL with no customer data in query or fragment. The browser may open that URL, but the saved request remains separate from WhatsApp. Opening does not prove sending/delivery/reading; record any actual message/handoff event only from confirmed provider data. |

`PublicOrder` and `CheckoutIntentResponse` must match `lib/store/contracts.ts`: INR currency, sanitized store-scoped items/events, seller-confirmation shipping state, validated chronological event types, and a final status event consistent with the returned status. Do not persist or return customer contact/address fields in `PublicOrder`; keep those only in the authorized durable order record. New checkout responses contain no access token. Legacy tokens use `STORE_TOKEN_PATTERN` only at the explicit one-time exchange boundary; new session cookies use 32 random bytes and never appear in URLs, metadata, or client state.

Prompt 6 must also define seller-side order read/update APIs with verified seller ownership, RLS, server status transitions, durable event history, and seller-confirmed shipping. Status transitions cannot be forged by a guest response. Unknown shipping must remain “seller will confirm,” never ₹0 or an invented delivery date.

## 7. Verification and release checklist

- [ ] Connect Supabase with secure server-only configuration and verified redirect allowlists.
- [ ] Enforce email verification, seller ownership, RLS, and one-store constraints on every protected operation.
- [ ] Implement durable draft reconciliation, slug uniqueness, and authenticated logo storage.
- [ ] Connect Razorpay with server-owned amounts, signature verification, webhooks, and reconciliation.
- [ ] Test real Supabase and Razorpay success, error, cancellation, refresh, and retry paths. Browser mocks are not production evidence.
- [ ] Confirm no token, password, secret, or payment credential appears in logs, URLs, screenshots, or client state.
- [ ] Implement durable physical-product customer orders with server re-pricing, idempotency, private confirmation/tracking tokens, event history, and seller-owned status transitions.
- [ ] Replace the four noindex showcase fixtures with authenticated seller-owned production catalogues; preserve `serverBacked: false` until real records exist.
- [ ] Implement an honest seller/WhatsApp handoff without claiming message sending, delivery, or reading from a browser open action.
- [ ] Complete durable contact persistence and transactional email.
- [ ] Confirm legal operator identity, addresses, tax/grievance details, and applicable timelines before legal publication.
- [ ] Run lint, TypeScript, unit tests, production build, Playwright, axe, and responsive checks against the integrated build.
- [ ] Complete production Search Console, social-preview/Rich Results, and field Core Web Vitals checks.

Google Drive is enabled in the latest connected-app note, but no new Drive file was used for Prompt 3. Supabase and Vercel remain off; enable the one needed for a later integration task before asking the agent to use it. Do not paste credentials into chat.

## 7. Prompt 2 historical QA evidence

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — **11/11 passed**.
- `npm run build` — passed; **50 static pages generated**.
- Full Playwright suite — **44/44 passed**.
- Auth/onboarding browser tests — **18/18 passed**.
- Payment browser tests — **8/8 passed**.
- Disconnected API/callback boundary tests — **2/2 passed**.
- Axe checks — **31 mobile routes and 14 representative desktop routes**, no automated violations in the run.
- Screenshots — **186 JPEGs** under ignored `qa/screenshots/`: 31 routes × 390px, 768px, and 1440px × viewport/full-page.

Browser interaction tests use mocked same-origin responses to exercise UI states. The separate real-handler tests verify that disconnected endpoints return `503 not_configured`. Neither form of testing connects Supabase or Razorpay.

## 9. Prompt 4 current frontend QA

- `npm run typecheck` and `npm run lint` — passed.
- `npm test` — **23/23 passed**.
- `npm run build` — passed; **113 static pages generated**.
- Full Playwright suite — **64 passed, 4 opt-in capture tests skipped**.
- Storefront regressions — **10/10 passed**, including gallery/variants/cart, validation/preserved input, unchanged-retry idempotency, duplicate-submit lock, distinct saved/opened/sent/confirmed copy, non-enumerating tracking, noindex/private metadata, 320px reflow, disconnected real handlers, and axe across seven route types at 390px/1440px.
- Storefront visual captures — opt-in suite **4/4 passed**; **84 full-page PNGs** across four previews × seven route types × mobile/tablet/desktop. See `qa/screenshots/storefront/manifest.json` (ignored QA artifacts).
- `npm audit --omit=dev` — **0 vulnerabilities**.

All four previews remain unmistakably illustrative and `noindex`; their cart/checkout interactions do not create orders. Confirmation captures intentionally show disconnected errors. Mocked browser success states are UI tests only, never live catalogue, inventory, payment, WhatsApp, Supabase, or seller-confirmation evidence.

See `ROUTE_CHECKLIST.md` for route-level evidence, `DEPLOYMENT.md` for release blockers, and `RESEARCH.md` for source notes.

## 8. Prompt 3 current frontend QA

- `npm run typecheck` and `npm run lint` — passed.
- `npm test` — **15/15 passed**.
- `npm run build` — passed; all **35 seller-dashboard routes** generated with **35 loading files**.
- Full Playwright suite — **54/54 passed** against the production build.
- Dashboard route/layout checks — **35/35** routes have one H1 and no 320px overflow.
- Dashboard axe — **35 mobile + 7 representative desktop** routes, no automated violations; public axe coverage also passed.
- Dashboard captures — **105 full-page + 105 viewport JPEGs** across 35 routes and three viewports.
- Seller regressions — **4/4 passed** for incomplete confirmations, bounded discounts, order-status refresh, and local-media URL exclusion.
- `npm audit --omit=dev` — **0 vulnerabilities**.

The complete route map, implementation notes, and Prompt 6 seller-API requirements are in `PROMPT3_HANDOFF.md`. Seller handlers remain disconnected and return `503 not_configured`; mocked browser responses are not production integration evidence.

## 9. Prompt 5 super-admin frontend boundary

The admin frontend uses only the page routes `/admin/login` and `/admin`; operational sections are selected with `/admin?section=…`. There is no public admin signup, browser `isAdmin` flag, email-domain authorization, self-promotion, or registry promotion/deletion control.

`lib/admin/server.ts` is intentionally a deny-by-default placeholder until Prompt 6 supplies a per-request Supabase SSR client, verified Auth claims, and an exact-UUID `admin_users` lookup. The browser receives only a server-issued `AdminSession` after an allowed result. It never receives service-role credentials, secret keys, or a client authorization flag. Unauthenticated, unverified, unregistered, disabled, configuration-failure, registry-outage, and service-unavailable results remain distinct and safe.

Prompt 6 must replace the disconnected catch-all boundary with verified, least-privilege handlers for:

| Operation | Required server contract |
| --- | --- |
| `POST /api/admin/login` | Generic non-enumerating login response and a safe server-owned `/admin` destination; set/refresh the verified session server-side. |
| `GET /api/admin/overview` | Real aggregate metrics, freshness, degraded-source list, and separate payment totals. |
| `GET /api/admin/sellers` | Seller/store records with current lifecycle, publication, subscription, and `updatedAt` state. |
| `PATCH /api/admin/sellers/:id/lifecycle` | Reauthorize the exact admin UUID, enforce expected current state/`updatedAt`, require reason and confirmation, persist the intervention, and return the updated seller plus audit entry. |
| `GET /api/admin/subscriptions` | Platform subscription/access records, never seller-reported order receipts. |
| `PATCH /api/admin/subscriptions/:id/intervention` | Enforce current state, reason, impact confirmation, and audit persistence; a manual grant is access only, never payment confirmation. |
| `GET /api/admin/payments/platform` | Sanitized Razorpay subscription receipt diagnostics and reconciliation state. |
| `GET /api/admin/subscription-orders` | Durable subscription intents/orders, including unresolved provider attachments; no raw provider payloads. |
| `PATCH /api/admin/subscription-orders/:id/reconcile` | Admin-supplied provider IDs plus fresh server-side Razorpay verification, optimistic version/idempotency checks, and an audited recovery result. |
| `GET /api/admin/payments/seller-reported` | Separately labelled seller-entered customer-order ledger entries; never combine with platform receipts. |
| `GET /api/admin/contacts` | Authorized support submissions and delivery state. |
| `GET /api/admin/email/outbox` | Sanitized provider acceptance/retry metadata; no message bodies or provider secrets. |
| `GET /api/admin/jobs` | Sanitized job runs and retry safety. |
| `PATCH /api/admin/jobs/:id/retry` | Enforce failed current state/`updatedAt`, side-effect warning, reason, confirmation, idempotency, and audit persistence. |
| `GET /api/admin/webhooks` | Sanitized event/reconciliation metadata only; no raw payload, signature, token, or stack trace. |
| `GET /api/admin/registry` | Read-only exact-UUID registry view; provisioning remains a separate audited bootstrap procedure. |
| `GET /api/admin/audit` | Authorized audit events with actor, target, reason, state summaries, and correlation IDs. |

All admin requests are same-origin, `credentials: "same-origin"`, and `cache: "no-store"`. Mutations use an idempotency key for an unchanged attempt, pending/duplicate-submit protection, shape-checked success responses, sanitized errors, and correlation IDs when supplied. The current catch-all returns `503 not_configured`; it is not a live admin service.

### Prompt 5 verification status

- `npm run typecheck`, `npm run lint`, and `npm test` pass; the unit suite is **30/30**.
- `npm run build` passes with **113 static pages** plus the dynamic admin routes.
- Full Playwright: **68 passed, 4 existing opt-in storefront captures skipped**. The four new admin browser tests use real disconnected routes only; they do not mock admin authorization or operations.
- Real login/configuration-error captures exist at **390px, 768px, and 1440px** under ignored `qa/admin/`; `qa/admin/manifest.json` records them.
- **Blocked:** allowed-admin and every internal-section capture, verified non-admin/unverified/disabled/registry-outage states, and failed/successful audited-action acceptance tests require genuine Prompt 6 services. No demo records, fake metrics, mock webhooks, or simulated admin session are used to fill those gaps.
