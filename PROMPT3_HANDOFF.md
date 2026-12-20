# Prompt 3 seller dashboard handoff

**Date:** 20 December 2026 (UTC)

**Branch:** `arena/98683239-beevoindia`

**Base:** `63abbdb64196e2b58891d53438c55c55427f7efe`

## Scope and status

Prompt 3 implements the frontend for **35 seller-dashboard routes** while leaving the public marketing chrome and layouts intact. The dashboard has its own responsive forest/lime shell, seller navigation, route-level loading UI, and explicit loading, error, empty, and unavailable states.

This is a frontend boundary, not a live seller backend. `app/api/seller/route.ts` and `app/api/seller/[...path]/route.ts` still return `503 not_configured`. No live Supabase authentication, seller-record persistence, Razorpay payment, WhatsApp delivery, or store publication is claimed. Supabase and Vercel remain off in the latest connected-app note; Google Drive is enabled but was not used for a new reference lookup in this pass.

## Route inventory

Every route below has a corresponding `page.tsx` and `loading.tsx` under `app/dashboard/**`. `lib/seller/routes.ts` is the canonical route/API map used by the unit and browser QA.

| Area | Routes |
| --- | --- |
| Overview | `/dashboard` |
| Orders | `/dashboard/orders`, `/dashboard/orders/[id]`, `/dashboard/orders/[id]/edit` |
| Products | `/dashboard/products`, `/dashboard/products/new`, `/dashboard/products/[id]`, `/dashboard/products/[id]/preview` |
| Categories | `/dashboard/categories`, `/dashboard/categories/new`, `/dashboard/categories/[id]` |
| Discounts | `/dashboard/discounts`, `/dashboard/discounts/new`, `/dashboard/discounts/[id]`, `/dashboard/discounts/[id]/usage` |
| Store | `/dashboard/store`, `/dashboard/store/branding`, `/dashboard/store/settings`, `/dashboard/store/policies`, `/dashboard/store/shipping`, `/dashboard/store/preview` |
| Insights | `/dashboard/analytics`, `/dashboard/analytics/sales`, `/dashboard/analytics/traffic`, `/dashboard/analytics/products`, `/dashboard/analytics/conversion` |
| Subscription | `/dashboard/subscription`, `/dashboard/subscription/plans`, `/dashboard/subscription/payment`, `/dashboard/subscription/renew`, `/dashboard/subscription/history` |
| Account | `/dashboard/account`, `/dashboard/account/security`, `/dashboard/account/profile-photo`, `/dashboard/account/notifications` |

Dynamic URLs use the server-provided record ID. The payment route accepts a fixed plan query such as `?plan=month`; an invalid or missing plan produces an explicit choose-a-term state.

## Implementation map

| Area | Files / responsibility |
| --- | --- |
| Shell and navigation | `components/dashboard/shell.tsx`, `app/dashboard/layout.tsx` — responsive sidebar/drawer, focus trap, Escape handling, active states, collapsed sidebar. |
| Shared UI and states | `components/dashboard/{primitives,resource,dialog,skeleton}.tsx`, `app/dashboard.css` — semantic headers/panels/tables, resource boundaries, dialogs, shape-matched skeletons. |
| Seller contracts and transport | `lib/seller/{contracts,client,metadata,routes,draft,media}.ts` — typed records, same-origin/no-store requests, idempotency keys, route map, owner-scoped tab drafts, saved-media URL guards. |
| Orders | `components/dashboard/orders.tsx` — search/status filters, pagination, valid transitions, item/customer snapshots, WhatsApp handoff, seller-reported payment ledger and entry. |
| Products | `components/dashboard/products.tsx`, `components/dashboard/previews.tsx` — INR pricing, media queue, inventory, options/variants, publication checklist, owner-only preview renderer. |
| Categories and discounts | `components/dashboard/catalogue.tsx` — category create/edit/reorder/archive, bounded discount targets/schedule/usage limit, paginated usage records. |
| Store and insights | `components/dashboard/{store,analytics}.tsx` — store sections/shared preview and server-supplied metrics with text alternatives. |
| Account and subscription | `components/dashboard/{account,subscription}.tsx` — profile/photo/security/notifications and fixed-term subscription/payment/history screens. |
| Disconnected handlers | `app/api/seller/**` — explicit unavailable responses until the Prompt 6 server phase. |

## Behavioral boundaries

- **Orders:** requested value is not revenue. Payment entries are labelled seller-reported and never presented as BEEVO-verified or subscription payments. WhatsApp opening does not claim sending, delivery, reading, or payment. Status transitions are limited to the defined workflow and refresh the confirmed record.
- **Products:** prices are INR. Only confirmed uploaded media with an HTTPS or root-relative saved URL enters a save payload. Local `blob:`/data previews never become saved media. Failed saves/uploads retain entered fields; confirmed files are removed from the retry queue while failed selections remain. Publication requires the checklist and a saved owner draft.
- **Drafts:** new/existing product drafts use owner- and record-scoped `sessionStorage` keys in the current tab. They are not a global localStorage cache or durable account storage. Local image files cannot be restored after a tab reload and must be reselected. If no verified account is available, the editor says that recovery is unavailable and keeps only its in-memory draft.
- **Categories/discounts:** category archiving preserves references. A discount requires at least one target product/category ID, a valid start/end window, and a positive whole-number usage limit. Unlimited discounts are not offered. The server must verify target ownership and enforce scope, schedule, and usage limits.
- **Store/account:** a failed initial load disables overwriting with blank form values; a confirmed empty store can still be created. Local logo/photo previews are separate from confirmed saved URLs. Email verification and account ownership remain server-enforced responsibilities.
- **Insights/subscription:** metrics, trends, funnel steps, receipts, and entitlement come only from server responses. Missing metrics remain unavailable rather than being estimated. Razorpay is only for BEEVO subscriptions; browser callbacks never prove payment or activate access.
- **Confirmation:** incomplete successful-looking mutation responses are treated as errors. Store/account/subscription responses are checked before success UI or form replacement. Seller API requests use same-origin credentials and no-store reads; mutations use idempotency keys where appropriate.

## Verified QA — 20 December 2026

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | **15/15 passed**, including seller route/API, media URL, and draft-key tests |
| `npm run build` | Passed; all **35 dashboard routes** generated |
| `npm audit --omit=dev` | **0 vulnerabilities** |
| Full Playwright suite | **54/54 passed** against the production build |
| Dashboard route/layout test | **35/35** routes have one H1 and no 320px horizontal overflow |
| Dashboard axe coverage | **35 mobile routes + 7 representative desktop routes**, no automated violations; public axe coverage also passed |
| Dashboard captures | **105 full-page + 105 viewport JPEGs** across 35 routes × mobile/tablet/desktop |
| Seller regressions | **4/4 passed**: incomplete product confirmation, bounded discount validation, confirmed order-transition refresh, and local-logo URL exclusion |

The dashboard screenshots are under ignored `qa/screenshots/dashboard/`; contact sheets are `qa/screenshots/dashboard-{mobile,tablet,desktop}-contact.jpg`. Selected full-size captures were reviewed after the final changes. Automated axe results supplement, rather than replace, manual keyboard/visual review.

Browser interaction tests use mocked same-origin responses to exercise success/error UI. Separate tests exercise the real disconnected handlers and confirm `503 not_configured`. Neither form of testing establishes a live Supabase or Razorpay integration.

## Prompt 6 work still required

1. Replace seller handlers with authenticated, verified-email, owner-scoped server endpoints; enforce RLS, grants/policies, one-store ownership, and server-only service-role access.
2. Implement durable product/store/category/discount/order persistence, media validation/storage, idempotency, conflict handling, and server-side publication checks.
3. Implement server-owned Razorpay subscription orders, signature verification, webhooks, reconciliation, receipts, and entitlement activation. Keep customer product payments outside Razorpay.
4. Implement actual WhatsApp handoff/delivery semantics only if a verified integration is supplied; never infer delivery from a link click.
5. Re-run real integration success, failure, cancellation, refresh, retry, authorization, and responsive/accessibility QA before release.

See `PROMPT6_HANDOFF.md` for the authentication/payment contract, `ROUTE_CHECKLIST.md` for route evidence, and `DEPLOYMENT.md` for release blockers.
