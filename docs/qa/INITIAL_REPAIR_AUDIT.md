# Initial master-repair audit

**Audit date:** 20 December 2026 (UTC)
**Branch:** `arena/2dafdc79-beevoindia`
**Baseline:** `13dfc41e6047c4627c62de26ac7a8bed8d60078e`
**Scope:** additive production-readiness repair for entitlement/RLS, inventory, customer-order access, Razorpay webhook deduplication, and durable contact email. This is an implementation audit, not a production deployment approval.

## Executive result

The code and disposable regression fixture now cover the requested repair paths. TypeScript, ESLint, **46/46 unit tests**, and the production Next.js build pass. The build generated **81 pages** and includes the new dynamic order-session and email-worker routes.

No migration has been applied to a live Supabase project. No live Razorpay, Resend, R2, Vercel, or production browser/provider verification has occurred. Local disconnected/mocked browser QA has now been run; it does not exercise real cookie issuance or provider delivery. The four showcase stores remain illustrative and are not production catalogue evidence. **Release remains blocked pending live migration, provider, and integrated browser QA.**

## Findings and remediation

| Area | Initial finding | Repair and regression evidence | Current status |
| --- | --- | --- | --- |
| Seller entitlement | Verified email alone could reach commerce mutations even with an expired subscription. | `20261221000006_master_repair.sql` adds active seller/store entitlement helpers and wraps existing commerce RPCs without changing their public signatures. Dashboard root, commerce layouts, and the seller catch-all API use verified/active guards. | Implemented in code and disposable fixture; live Auth/RLS QA pending. |
| Recovery boundary | A blanket active-seller guard could lock expired but verified sellers out of renewal and account recovery. | Root dashboard requires verified identity; account and subscription routes remain outside the active-commerce guard. Subscription payment creation still uses verified seller context so renewal remains reachable. | Implemented; live expired-seller browser QA pending. |
| One-store / RLS | RPC checks alone would not protect direct Data API access; grants and policies must be audited together. | Earlier `000002` already revokes direct authenticated table and column mutations. Owner-scoped RLS reads, service-role-only transactional RPCs, and cross-tenant fixture checks remain in force. No redundant grant migration was added. | Disposable allow/deny checks pass; live Supabase policy/grant inspection pending. |
| Inventory | Checkout could save an order without an atomic stock reservation or auditable stock movement. | `000007_inventory.sql` adds order-item reservation triggers, stock decrement, append-only ledger, confirmation/cancellation synchronization, and expiry RPC. `000009_production_hardening.sql` makes expiry safe for fully and partially expired orders. | Disposable reservation, discount, cancellation, expiry, and exactly-once ledger checks pass. |
| Customer order access | Checkout returned a bearer token and confirmation/tracking required it in request bodies; token URLs encouraged credential persistence. | `000008_order_sessions.sql` adds hashed, store/reference-scoped, one-hour sessions and one-time legacy exchange. Checkout returns sanitized order data and sets an HttpOnly cookie. Normal lookup rejects `accessToken`; only `/orders/exchange` accepts a legacy token. Old confirmation links remove the token from the address bar after successful exchange. Reference-keyed cookies prevent one order's cookie from authorizing another reference. | Unit/client and SQL session checks pass; local mocked browser flow passes, while real Set-Cookie, exchange, expiration, and cross-reference QA remains pending. |
| Razorpay webhooks | Webhook identity and replay handling needed a durable provider-header boundary. | `lib/backend/payment-service.ts` requires `x-razorpay-event-id`, checks body/header agreement, inserts first against unique `webhook_events.event_id`, handles `23505`, and fetches the payment before reconciliation. Raw-body signature verification remains in the route/adapter. | Header identity and uniqueness fixture tests pass; live signature, retry, and provider API QA pending. |
| Durable email | Contact/outbox RPCs existed, but no application worker consumed the outbox; a crashed claim could remain stuck. | `000009_production_hardening.sql` adds leased, token-owned claims, safe completion, bounded retry behavior, and stale-claim recovery. `lib/backend/email-worker.ts` processes bounded batches without exposing message bodies/raw provider errors. `POST /api/jobs/email-outbox` requires a server-held secret header. | Worker state-machine tests and SQL claim/finish tests pass; live Resend and scheduler QA pending. |
| Traffic/conversion analytics | No durable traffic or conversion event source exists. | Known analytics views remain explicitly unavailable rather than fabricating metrics. | Unchanged; not a repair success claim. |

## Migration inventory

Apply only after reviewing the target database and taking the normal backup/restore precautions:

1. `supabase/migrations/20261221000006_master_repair.sql` — active entitlement helpers and commerce RPC wrappers.
2. `supabase/migrations/20261221000007_inventory.sql` — reservations, ledger, stock triggers, and expiry operation.
3. `supabase/migrations/20261221000008_order_sessions.sql` — hashed order sessions and one-time legacy exchange.
4. `supabase/migrations/20261221000009_production_hardening.sql` — durable email claims and safe expiry hardening.

The migrations are additive relative to the baseline and are loaded in that order by `tests/backend-migrations.test.ts`. They have **not** been live-applied. The fixture uses PGlite and an Auth stub; it is not a substitute for `supabase test db`, PostgREST role testing, or production migration verification.

## Executed verification

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | **46/46 passed** |
| `npm run build` | Passed; Next.js 16.5.3, **81 pages** generated |
| Disposable PGlite/Auth-stub migration fixture | Passed within the 46-test run, including entitlement, tenant, inventory, webhook uniqueness, order sessions, and email claims |
| Live Supabase / PostgREST / RLS | Not run — credentials/access not available |
| Live Razorpay signature/API/webhook delivery | Not run — credentials/access not available |
| Live Resend delivery and scheduler | Not run — credentials/access not available |
| Production browser/provider QA | Pending; local/disconnected and mocked UI tests are not provider evidence |
| Storefront Playwright/axe suite | **10/10 passed** against the built app with the packaged Chromium |
| Seller/dashboard regression rerun | **7/7 passed** after preserving the disconnected workspace shell |
| Playwright regression rerun | **67/67 passed** in 4.6 minutes using `LD_LIBRARY_PATH=/tmp/al2023/lib CHROMIUM_PATH=/tmp/chromium npx playwright test --grep-invert 'screenshots: every public route\|storefront full-page captures'`. This includes the dashboard capture test but excludes the public and storefront capture tests. The initial pre-fix full run was 60 passed, 8 failed, 4 skipped. The contact browser test now mocks an explicit 503; a separate disconnected API test checks the real response. Captures and passing route checks are not visual sign-off or integrated-provider evidence. |

## Required live QA before release

1. Apply migrations to a staging Supabase project and inspect table grants, RLS policies, function privileges, and triggers. Run two-seller, unverified-seller, disabled-admin, cross-store, and expired-subscription allow/deny tests through the real Data API.
2. Exercise signup, email verification, login, password recovery, account update, subscription history, renewal, and expired-seller commerce denial in a real browser. Confirm renewal and recovery remain reachable.
3. Run guest checkout with variants, discounts, idempotent retries, insufficient stock, cancellation, and reservation expiry. Verify stock and ledger rows after each transition and confirm no customer PII appears in public responses.
4. Verify checkout and exchange `Set-Cookie` attributes (`HttpOnly`, `Secure` in production, `SameSite=Lax`, narrow path, expiry), cookie replay, cross-store/reference denial, expiration, and one-time legacy exchange. Confirm tokens are absent from new response JSON and new confirmation URLs.
5. Configure Razorpay Test mode webhooks at a public staging URL. Test valid/invalid raw-body signatures, missing/mismatched event headers, duplicate and concurrent deliveries, transient failure/retry, out-of-order events, and provider payment reconciliation. Do not use mocked webhooks as production evidence.
6. Configure a verified Resend sender domain and a secret scheduler credential. Run the email worker against queued, transient-failure, permanent-failure, crashed-lease, and duplicate-acceptance cases; inspect outbox state without exposing message contents.
7. Run the full Playwright/axe/responsive suite against the integrated build and visually review captures, including the public and storefront capture suites excluded from the local rerun. Complete production social-preview, Search Console, and field Core Web Vitals checks. Record screenshots and exact commands in the QA manifest; do not commit credentials or private order data.

## Configuration required for the repair

The existing `STORE_TOKEN_PEPPER` remains required for checkout token derivation/blinding and session hashes. The new email worker additionally requires `EMAIL_WORKER_SECRET` (at least 32 random characters), a server-only `x-email-worker-key` header from the scheduler, Supabase service-role configuration, and Resend configuration with a verified sender domain. Secrets must remain in the deployment secret manager and must never be committed or sent in URLs.

## Release decision

**Not production-ready yet.** The repair is implemented and locally verified at the unit/disposable-fixture/build level. Live migration, real provider, scheduler, and browser acceptance remain explicit blockers. No claim of live payment entitlement, inventory correctness in production, webhook delivery, or email delivery is made from this audit alone.
