# Seller access matrix — partial implementation audit

Baseline `e219551f69b3ed07568d3357a741803f7d447594`; changes on this branch are **not applied to a live database**. PGlite tests use an Auth stub, not PostgREST. This matrix states the intended boundary and the current implementation, not a production certification.

| Data or action | Intended access | Current evidence / outstanding issue |
| --- | --- | --- |
| Account profile, security and avatar | Verified owner; enabled admin as appropriate | Seller/account operations remain verified-owner operations. Migration 000011 allows reading the currently referenced avatar, subject to the existing owner policy. Real Auth testing pending. |
| Subscription status, history and renewal | Verified owner; enabled admin; payment settlement service only | Existing owner policies and verified-seller payment context remain. Live expired-account and payment tests pending. |
| Products, variants, images and categories | Active entitled owner; enabled admin | 000011 adds restrictive read policies alongside existing policies; writes remain RPC-mediated. Anonymous catalogue is served through the existing server-side public renderer, not direct table grants. |
| Discounts, discount targets and usages | Active entitled owner; enabled admin | 000011 restrictive reads; existing validated RPCs handle writes. |
| Orders, customer names, phone, address, items, events, status history, seller-recorded payments | Active entitled owner; enabled admin | 000011 restrictive reads, including against existing permissive `FOR ALL` policies. Test through real PostgREST before release. |
| Inventory reservations and ledger | Active entitled owner; enabled admin; service for processing | 000011 restrictive reads; expiry service RPC only. Concurrency and grants require real PostgreSQL tests. |
| Store settings and publication | Active seller for commerce operations; only minimal identity for renewal | **OPEN:** `stores` remains owner-readable to preserve onboarding/renewal, including more fields than minimally required. Replace the recovery query with a limited server-side DTO/RPC and tighten RLS before launch. |
| Seller action receipts | Active entitled owner | 000011 restricts reads; transactional functions manage writes. |
| Analytics | Active entitled owner | Traffic and conversion remain unavailable; full metric/data-access audit pending. |
| Notifications | Account preferences exist; intended delivery is active seller where applicable | Delivery is incomplete; do not represent preferences as proof of delivery. |
| Audit, contact, job and webhook records | Enabled exact-UUID admin or service role | Existing admin controls; real enabled/disabled admin and cross-tenant verification pending. |
| Service-role functions and public checkout | Service only | Existing grants; public checkout goes through server endpoints. Full execute-grant audit and live privilege tests still required. |

An admin's `beevo_is_admin()` requires a matching verified Auth UUID, email, enabled registry row and super-admin role. No anonymous role should be granted private order records. The complete policy/grant inventory, including `SECURITY DEFINER` search paths, remains a release blocker.
