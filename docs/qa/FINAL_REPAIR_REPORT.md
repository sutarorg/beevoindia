# Operational completion report — in progress

## Release decision: NOT READY

This is a partial repair, not completion or launch approval. Baseline was `e219551f69b3ed07568d3357a741803f7d447594`; the checkout was clean at the beginning of the pass. No production service or database was modified. Current official-documentation research is in `RESEARCH.md`.

## Changes made in this pass

- `20261221000010_inventory_expiry_order_lock.sql`: use order-first locking for the expiry/confirmation race; extend the minimum unconfirmed reservation period to 24 hours; keep bounded, transactional expiry and unique ledger movements. Real concurrent testing is required.
- `20261221000011_private_commerce_reads.sql`: restrictive authenticated RLS policies for order PII, catalogue, discounts, inventory, payment entries and action receipts while keeping seller/subscription recovery reads. Store settings remain overbroad; see the access matrix.
- `app/api/jobs/inventory-expiry/route.ts`, `lib/backend/inventory-worker.ts`, `lib/backend/cron-auth.ts`, `vercel.json`: a protected bounded inventory invocation with basic job records and a proposed Vercel Schedules definition. It is not deployed or verified; its configuration can activate on production deployment.
- `app/api/jobs/email-outbox/route.ts`, `.env.example`: accept the independent Vercel schedule bearer secret while preserving the existing email-specific credential. Email is deliberately **not** scheduled in this branch pending safe ambiguous-retry handling.
- Customer checkout/confirmation and seller order status UI disclose possible expiry after 24 hours. No seller notification delivery was added.
- `tests/backend-migrations.test.ts`, `tests/cron-auth.test.ts`: disposable-fixture checks for early and eventual expiry and expired-seller private reads, plus scheduler authentication checks. They do not replace concurrent real database and PostgREST tests.
- Research, deployment hold, access matrix and operational notes were added or updated. A full route/action audit and the other requested documentation are not complete.

## Verification performed

| Check | Outcome |
| --- | --- |
| `npm ci` | Passed, 423 packages installed, npm reported 0 vulnerabilities |
| `npm run typecheck` | Passed after source edits |
| `npm run lint` | Passed after source edits |
| `npm test` | 49 passed, 0 failed, 0 skipped; includes PGlite/Auth-stub migration fixture |
| `npm run build` | Passed after source edits, disconnected production build |
| `LD_LIBRARY_PATH=/tmp/al2023/lib CHROMIUM_PATH=/tmp/chromium npx playwright test tests/e2e/storefront.spec.ts tests/e2e/seller-regressions.spec.ts tests/e2e/integration-boundaries.spec.ts` | 16 passed, 0 failed, 0 skipped, disconnected/mocked build; includes storefront axe checks. Not a real-service journey. |
| Real PostgreSQL concurrency, Supabase Auth/RLS/PostgREST, pgTAP | Not run: no isolated database, Docker, Supabase CLI or provider credentials available; the Supabase app is turned off |
| Razorpay, Resend, R2, external Vercel scheduled run | Not run: isolated credentials and configuration unavailable; the Vercel app is turned off |
| Full integrated browser/visual/performance/CI acceptance | Not run |

## Critical outstanding work

1. Validate order-first locking with real PostgreSQL concurrency, including confirmation versus expiry, two workers, last stock, and multi-product lock order. Fix any deadlocks and prove retry/recovery. Apply and test migrations in isolated staging only.
2. The `stores` table is still owner-readable for onboarding/renewal and exposes more than the minimum recovery data. Narrow the recovery contract and policies; audit every grant, function and direct PostgREST read/write with active, expired, cross-tenant, unverified and disabled-admin roles.
3. Implement safe email handling for ambiguous responses beyond Resend's 24-hour idempotency window before scheduling. Confirm actual contact acceptance, recipient, provider ID, delivery events and safe replay; never claim delivery from acceptance.
4. Configure, enable and observe the proposed schedule in isolated staging; add operational alerts, stale-run handling and audited manual replay. Vercel path targets do not retry failures. No schedule is externally verified.
5. Verify Razorpay test-mode lifecycle/webhooks and R2 upload/security in isolated accounts. Payment reconciliation and subscription expiry automation remain incomplete.
6. Implement payment balance/cancellation protections and stable retries, real analytics, durable seller notification delivery and eligible dynamic sitemap. No false data should be substituted.
7. Complete actual route-by-route source and browser/action inventory, integrated screenshots, responsive and performance checks, CI including pgTAP, all requested architecture/deployment documents, and full final acceptance.

See `docs/operations/JOBS_AND_SCHEDULING.md` and `docs/architecture/SELLER_ACCESS_MATRIX.md` for exact boundaries. No provider was genuinely connected in this pass; no complete seller or customer business journey was verified.
