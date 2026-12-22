import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const UA = "33333333-3333-4333-8333-333333333333";
const UNVERIFIED = "44444444-4444-4444-8444-444444444444";
const U4 = "55555555-5555-4555-8555-555555555555";

/** Disposable PostgreSQL-compatible RLS/transaction checks; no Supabase calls. */
test("Prompt 6 migrations enforce tenant, replay, onboarding, and admin boundaries", async (t) => {
  const db = new PGlite();
  await db.waitReady;
  t.after(async () => { await db.close(); });
  // SQL result rows are intentionally dynamic in this disposable fixture.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q = async (text: string, params: unknown[] = []) => (await db.query(text, params)).rows as Record<string, any>[];
  const one = async (text: string, params: unknown[] = []) => (await q(text, params))[0];
  const role = async (name: string, userId?: string) => {
    await db.exec("reset role");
    await db.exec(`set role ${name}`);
    if (userId) await q("select set_config('app.user_id', $1, false)", [userId]);
  };

  await db.exec(`
    create schema auth;
    create table auth.users (
      id uuid primary key, email text, email_confirmed_at timestamptz,
      raw_user_meta_data jsonb default '{}'::jsonb
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('app.user_id', true), '')::uuid
    $$;
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
  `);
  for (const file of [
    "supabase/migrations/20261221000000_prompt6_backend.sql",
    "supabase/migrations/20261221000001_prompt6_rpc.sql",
    "supabase/migrations/20261221000002_prompt6_operations.sql",
    "supabase/migrations/20261221000003_prompt6_seller_rpc.sql",
    "supabase/migrations/20261221000004_prompt6_discount_checkout.sql",
    "supabase/migrations/20261221000005_prompt6_admin_reconciliation.sql",
    "supabase/migrations/20261221000006_master_repair.sql",
    "supabase/migrations/20261221000007_inventory.sql",
    "supabase/migrations/20261221000008_order_sessions.sql",
    "supabase/migrations/20261221000009_production_hardening.sql",
    "supabase/migrations/20261221000010_inventory_expiry_order_lock.sql",
    "supabase/migrations/20261221000011_private_commerce_reads.sql",
  ]) {
    // PGlite has gen_random_uuid built in but does not ship Supabase's
    // pgcrypto extension. The rest of the migration is executed unchanged.
    const sql = readFileSync(file, "utf8").replace("create extension if not exists pgcrypto;", "-- PGlite built-in UUID support");
    await db.exec(sql);
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${U1}', 'one@example.com', now()),
      ('${U2}', 'two@example.com', now()),
      ('${UA}', 'admin@example.com', now()),
      ('${UNVERIFIED}', 'unverified@example.com', null);
  `);
  await q("insert into public.admin_users (auth_user_id, email) values ($1, 'admin@example.com')", [UA]);
  const seller1 = (await one("select id from public.sellers where auth_user_id=$1", [U1])).id;
  const seller2 = (await one("select id from public.sellers where auth_user_id=$1", [U2])).id;
  const unverifiedSeller = (await one("select id from public.sellers where auth_user_id=$1", [UNVERIFIED])).id;
  await q(`
    insert into public.stores (seller_id, slug, display_name, whatsapp_number, publication_status) values
      ($1, 'seller-one', 'Seller One', '9876543210', 'published'),
      ($2, 'seller-two', 'Seller Two', '9876543211', 'published')
  `, [seller1, seller2]);
  const store1 = (await one("select id from public.stores where slug='seller-one'")).id;
  const store2 = (await one("select id from public.stores where slug='seller-two'")).id;
  await q(`
    insert into public.seller_subscriptions (seller_id, plan_id, status, starts_at, ends_at, access_source) values
      ($1, 'month', 'active', now(), now()+interval '30 days', 'razorpay_verified'),
      ($2, 'month', 'active', now(), now()+interval '30 days', 'razorpay_verified')
  `, [seller1, seller2]);
  await q(`
    insert into public.products (store_id, name, slug, price_minor, stock, publication_status) values
      ($1, 'One Product', 'one-product', 1000, 10, 'published'),
      ($2, 'Two Product', 'two-product', 2000, 10, 'published')
  `, [store1, store2]);
  const product1 = (await one("select id from public.products where store_id=$1", [store1])).id;
  const product2 = (await one("select id from public.products where store_id=$1", [store2])).id;
  const variant1 = (await one("select id from public.product_variants where product_id=$1", [product1])).id;

  // Browser roles cannot execute the service-role-only transactional RPCs.
  assert.equal((await one("select has_function_privilege('authenticated', 'public.beevo_checkout_intent(text,jsonb,jsonb,text,text,text,text)', 'EXECUTE') as allowed")).allowed, false);
  assert.equal((await one("select to_regclass('public.order_access_tokens') as table_name")).table_name, null);
  assert.equal((await one("select has_function_privilege('authenticated', 'public.beevo_check_rate_limit(text,integer,integer)', 'EXECUTE') as allowed")).allowed, false);
  assert.equal((await one("select has_function_privilege('authenticated', 'public.beevo_begin_subscription_order(uuid,text,text,text)', 'EXECUTE') as allowed")).allowed, true);
  assert.equal((await one("select has_function_privilege('anon', 'public.beevo_begin_subscription_order(uuid,text,text,text)', 'EXECUTE') as allowed")).allowed, false);
  assert.equal((await one("select has_function_privilege('authenticated', 'public.beevo_admin_reconcile_subscription_order(uuid,uuid,text,text,text,text,timestamptz,text,boolean,text,text,text)', 'EXECUTE') as allowed")).allowed, false);

  await role("service_role");
  const customer = {
    fullName: "Test Customer", phone: "+91 98765 43210", email: "customer@example.com",
    addressLine1: "123 Main Street", addressLine2: "", locality: "Pune", city: "Pune",
    state: "Maharashtra", pincode: "411001", note: "",
  };
  const checkout = [
    "seller-one", JSON.stringify([{ productId: product1, variantId: variant1, quantity: 2 }]),
    JSON.stringify(customer), "checkout-key-1", "a".repeat(64), "b".repeat(64), "BEV-AAAAAAAAAAAA",
  ];
  const checkoutSql = "select public.beevo_checkout_intent($1::text,$2::jsonb,$3::jsonb,$4::text,$5::text,$6::text,$7::text) as result";
  const created = (await one(checkoutSql, checkout)).result;
  assert.equal(created.ok, true);
  assert.equal(created.replayed, false);
  assert.equal(created.handoff_url, "https://wa.me/919876543210");
  const replayed = (await one(checkoutSql, [...checkout.slice(0, 6), "BEV-BBBBBBBBBBBB"])).result;
  assert.equal(replayed.ok, true);
  assert.equal(replayed.replayed, true);
  assert.equal(replayed.order_id, created.order_id);
  assert.equal("access_token" in replayed, false);
  assert.equal((await one("select count(*)::int as count from public.orders")).count, 1);
  assert.equal((await one("select access_token_hash from public.orders where id=$1", [created.order_id])).access_token_hash, "b".repeat(64));
  const wrongTokenScope = (await one(checkoutSql, [...checkout.slice(0, 5), "c".repeat(64), checkout[6]])).result;
  assert.equal(wrongTokenScope.ok, false);
  assert.equal(wrongTokenScope.error, "reconciliation_required");
  const initialReservation = await one("select status,stock_reserved from public.inventory_reservations where order_id=$1", [created.order_id]);
  assert.equal(initialReservation.status, "reserved");
  assert.equal(initialReservation.stock_reserved, true);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, 8);
  assert.equal((await one("select count(*)::int as count from public.inventory_ledger_entries where order_id=$1", [created.order_id])).count, 1);

  const crossTenant = (await one(checkoutSql, [
    "seller-one", JSON.stringify([{ productId: product2, variantId: null, quantity: 1 }]),
    JSON.stringify(customer), "checkout-key-2", "c".repeat(64), "e".repeat(64), "BEV-CCCCCCCCCCCC",
  ])).result;
  assert.equal(crossTenant.ok, false);
  assert.equal(crossTenant.error, "invalid_request");

  const contactParams = ["Test Sender", "sender@example.com", "General question", "This is a sufficiently detailed support message.", "contact-key-1", "f".repeat(64)];
  const contactSql = "select public.beevo_submit_contact($1::text,$2::text,$3::text,$4::text,$5::text,$6::text) as result";
  assert.equal((await one(contactSql, contactParams)).result.ok, true);
  assert.equal((await one(contactSql, contactParams)).result.replayed, true);
  assert.equal((await one("select count(*)::int as count from public.email_outbox")).count, 1);

  // A claimed email has a lease and an owner token. Acceptance is terminal and
  // replay-safe; a stale token cannot downgrade it or a newer claim.
  const claimedEmailRows = await q("select * from public.beevo_claim_email_outbox(1)");
  assert.equal(claimedEmailRows.length, 1);
  const claimedEmail = claimedEmailRows[0];
  assert.equal(claimedEmail.status, "processing");
  assert.equal(claimedEmail.attempts, 1);
  assert.ok(claimedEmail.claim_token);
  const finishClaimSql = "select public.beevo_finish_email_claim($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::boolean) as result";
  const acceptedEmail = (await one(finishClaimSql, [claimedEmail.id, claimedEmail.claim_token, "accepted", "re_test_123", null, true])).result;
  assert.equal(acceptedEmail.ok, true);
  assert.equal(acceptedEmail.replayed, false);
  const acceptedReplay = (await one(finishClaimSql, [claimedEmail.id, claimedEmail.claim_token, "accepted", "re_test_123", null, true])).result;
  assert.equal(acceptedReplay.replayed, true);
  const staleEmailFinish = (await one(finishClaimSql, [claimedEmail.id, "00000000-0000-4000-8000-000000000099", "failed", null, "stale worker", true])).result;
  assert.equal(staleEmailFinish.error, "lease_lost");
  assert.equal((await one("select status from public.email_outbox where id=$1", [claimedEmail.id])).status, "accepted");

  // A second row simulates a crashed worker. An expired lease is reclaimable,
  // and a permanent failure is not immediately claimed again.
  const secondContactParams = ["Second Sender", "second@example.com", "General question", "This is another sufficiently detailed support message.", "contact-key-2", "1".repeat(64)];
  assert.equal((await one(contactSql, secondContactParams)).result.ok, true);
  const secondOutbox = await one("select o.* from public.email_outbox o join public.contact_messages c on c.id=o.contact_id where c.idempotency_key='contact-key-2'");
  await role("postgres");
  await q("update public.email_outbox set status='processing', attempts=1, claim_token=null, lease_expires_at=now()-interval '1 minute' where id=$1", [secondOutbox.id]);
  await role("service_role");
  const recoveredEmailRows = await q("select * from public.beevo_claim_email_outbox(1)");
  assert.equal(recoveredEmailRows.length, 1);
  const recoveredEmail = recoveredEmailRows[0];
  assert.equal(recoveredEmail.id, secondOutbox.id);
  assert.equal(recoveredEmail.attempts, 2);
  assert.ok(recoveredEmail.claim_token);
  assert.equal((await one(finishClaimSql, [recoveredEmail.id, "00000000-0000-4000-8000-000000000099", "failed", null, "stale worker", true])).result.error, "lease_lost");
  const permanentFailure = (await one(finishClaimSql, [recoveredEmail.id, recoveredEmail.claim_token, "failed", null, "safe permanent failure", false])).result;
  assert.equal(permanentFailure.ok, true);
  assert.equal((await one("select retryable from public.email_outbox where id=$1", [secondOutbox.id])).retryable, false);
  assert.equal((await one("select email_delivery from public.contact_messages where id=$1", [secondOutbox.contact_id])).email_delivery, "failed");
  assert.equal((await q("select * from public.beevo_claim_email_outbox(1)")).length, 0);

  for (const expected of [true, true, false]) {
    assert.equal((await one("select public.beevo_check_rate_limit('test-key'::text,2,300) as result")).result.allowed, expected);
  }

  await role("postgres");
  await q("insert into public.platform_subscription_orders (seller_id,plan_id,provider_order_id,amount_minor,status) values ($1,'month','order_test123',29900,'pending')", [seller1]);
  await role("service_role");
  const paymentParams = [seller1, "order_test123", "pay_test123", 29900, "INR", "captured", true, null];
  const paymentSql = "select public.beevo_reconcile_subscription($1::uuid,$2::text,$3::text,$4::bigint,$5::text,$6::text,$7::boolean,$8::text) as result";
  const paid = (await one(paymentSql, paymentParams)).result;
  assert.equal(paid.ok, true);
  assert.equal(paid.status, "verified");
  const replayPayment = (await one(paymentSql, paymentParams)).result;
  assert.equal(replayPayment.replayed, true);
  assert.equal(replayPayment.subscription.ends_at, paid.subscription.ends_at);
  assert.equal((await one("select count(*)::int as count from public.platform_payment_receipts")).count, 1);
  // A verified order must not return an incomplete receipt after a replay or
  // partial legacy write; repair the receipt without extending the term again.
  await role("postgres");
  await q("update public.platform_payment_receipts set status='pending', reconciliation_status='pending', processed_at=null where provider_payment_id='pay_test123'");
  await role("service_role");
  const repairedPayment = (await one(paymentSql, paymentParams)).result;
  assert.equal(repairedPayment.ok, true);
  assert.equal(repairedPayment.subscription.ends_at, paid.subscription.ends_at);
  const repairedReceipt = await one("select status,reconciliation_status from public.platform_payment_receipts where provider_payment_id='pay_test123'");
  assert.equal(repairedReceipt.status, "verified");
  assert.equal(repairedReceipt.reconciliation_status, "complete");

  // A subscription intent is claimed before the external provider call. An
  // unknown provider id blocks another order; a confirmed id can be replayed.
  await role("authenticated", U2);
  const beginSql = "select public.beevo_begin_subscription_order($1::uuid,$2::text,$3::text,$4::text) as result";
  const beginParams = [seller2, "month", "begin-key-1", "a".repeat(64)];
  const intent = (await one(beginSql, beginParams)).result;
  assert.equal(intent.ok, true);
  assert.equal(intent.created, true);
  assert.equal(intent.order.provider_order_id, null);
  assert.equal(intent.order.status, "reconciliation");
  assert.equal((await one(beginSql, beginParams)).result.error, "reconciliation_required");
  assert.equal((await one(beginSql, [seller2, "quarter", "begin-key-1", "a".repeat(64)])).result.error, "conflict");
  assert.equal((await one(beginSql, [seller2, "month", null, "a".repeat(64)])).result.error, "reconciliation_required");
  assert.equal((await one("select count(*)::int as count from public.platform_subscription_orders where seller_id=$1 and status in ('pending','reconciliation')", [seller2])).count, 1);
  await role("service_role");
  await q("update public.platform_subscription_orders set provider_order_id='order_begin123',status='pending' where seller_id=$1 and provider_order_id is null", [seller2]);
  await role("authenticated", U2);
  const confirmedIntentReplay = (await one(beginSql, beginParams)).result;
  assert.equal(confirmedIntentReplay.ok, true);
  assert.equal(confirmedIntentReplay.replayed, true);
  assert.equal(confirmedIntentReplay.order.provider_order_id, "order_begin123");
  await role("service_role");
  await q("update public.platform_subscription_orders set provider_payment_id='pay_pending_existing' where seller_id=$1", [seller2]);
  await role("authenticated", U2);
  const pendingPaymentReplay = (await one(beginSql, beginParams)).result;
  assert.equal(pendingPaymentReplay.ok, false);
  assert.equal(pendingPaymentReplay.error, "reconciliation_required");
  await role("service_role");
  await q("update public.platform_subscription_orders set provider_payment_id=null where seller_id=$1", [seller2]);
  await q("delete from public.platform_subscription_orders where seller_id=$1", [seller2]);

  // Onboarding drafts are versioned in SQL, normalize phone numbers, and create
  // the default variant without trusting browser-supplied prices or logos.
  await role("postgres");
  await q("insert into auth.users (id,email,email_confirmed_at) values ($1,'four@example.com',now())", [U4]);
  const seller4 = (await one("select id from public.sellers where auth_user_id=$1", [U4])).id;
  const draft = {
    currentStep: 5, furthestStep: 5,
    business: { name: "Four Goods", category: "handmade", contactName: "Four Owner" },
    store: { displayName: "Four Store", slug: "four-store", description: "Physical goods", logo: null },
    contact: { whatsappCountryCode: "+91", whatsappNumber: "+91 98765 43212", businessEmail: "four@example.com", businessPhone: "" },
    product: { name: "Four Product", description: "A physical product", price: "125.50" },
    plan: "month", paymentOrderId: null, updatedAt: null,
  };
  await role("authenticated", U4);
  const saved = (await one("select public.beevo_save_onboarding_draft($1::uuid,$2::jsonb,null::bigint) as result", [seller4, JSON.stringify(draft)])).result;
  assert.equal(saved.ok, true);
  assert.equal(saved.version, 1);
  const conflict = (await one("select public.beevo_submit_onboarding($1::uuid,$2::jsonb,99::bigint) as result", [seller4, JSON.stringify(draft)])).result;
  assert.equal(conflict.error, "conflict");
  const submitted = (await one("select public.beevo_submit_onboarding($1::uuid,$2::jsonb,1::bigint) as result", [seller4, JSON.stringify(draft)])).result;
  assert.equal(submitted.ok, true);
  assert.equal(submitted.version, 2);
  const fourStore = await one("select id,whatsapp_number from public.stores where seller_id=$1", [seller4]);
  assert.equal(fourStore.whatsapp_number, "9876543212");
  assert.equal((await one("select count(*)::int as count from public.product_variants v join public.products p on p.id=v.product_id where p.store_id=$1", [fourStore.id])).count, 0);
  await role("postgres");
  assert.equal((await one("select count(*)::int as count from public.product_variants v join public.products p on p.id=v.product_id where p.store_id=$1", [fourStore.id])).count, 1);
  await role("authenticated", U4);
  assert.equal((await one("select public.beevo_check_store_slug('clothing-preview') as result")).result.available, false);
  await assert.rejects(q("update public.onboarding_drafts set version=99 where seller_id=$1", [seller4]));

  // Exact admin UUID authorization, optimistic versions, and audit snapshots.
  await role("postgres");
  const seller2Before = await one("select updated_at from public.sellers where id=$1", [seller2]);
  await q("insert into public.job_runs (name,status,retry_safe,sanitized_error) values ('email-worker','failed',true,'safe test failure')");
  const job = await one("select id,updated_at from public.job_runs where name='email-worker'");
  await role("authenticated", UA);
  assert.equal((await one("select public.beevo_is_admin() as allowed")).allowed, true);
  const lifecycle = (await one("select public.beevo_admin_seller_lifecycle($1::uuid,'suspended','Temporary test suspension',true,$2::timestamptz,'corr-1','admin-key-1') as result", [seller2, seller2Before.updated_at])).result;
  assert.equal(lifecycle.ok, true);
  const audit = await one("select before_summary,after_summary from public.admin_audit_events where correlation_id='corr-1'");
  assert.equal(audit.before_summary.lifecycleStatus, "active");
  assert.equal(audit.after_summary.lifecycleStatus, "suspended");
  const sub1 = await one("select id,ends_at,updated_at from public.seller_subscriptions where seller_id=$1", [seller1]);
  const newEnd = new Date(Date.parse(sub1.ends_at) + 10 * 86400000).toISOString();
  const intervention = (await one("select public.beevo_admin_subscription_intervention($1::uuid,'extend',$2::timestamptz,'Extend for tested renewal',true,$3::timestamptz,'corr-2','admin-key-2') as result", [sub1.id, newEnd, sub1.updated_at])).result;
  assert.equal(intervention.ok, true);
  const retried = (await one("select public.beevo_admin_job_retry($1::uuid,$2::timestamptz,'Retry safe worker test',true,'corr-3','admin-key-3') as result", [job.id, job.updated_at])).result;
  assert.equal(retried.ok, true);

  // Unchanged admin retries return the original receipt; changing the payload
  // under the same key conflicts instead of applying a second intervention.
  const lifecycleReplay = (await one("select public.beevo_admin_seller_lifecycle($1::uuid,'suspended','Temporary test suspension',true,$2::timestamptz,'corr-1','admin-key-1') as result", [seller2, seller2Before.updated_at])).result;
  assert.equal(lifecycleReplay.ok, true);
  assert.equal(lifecycleReplay.audit.correlation_id, "corr-1");
  const changedLifecycle = (await one("select public.beevo_admin_seller_lifecycle($1::uuid,'active','A different reason for the same key',true,$2::timestamptz,'corr-1','admin-key-1') as result", [seller2, seller2Before.updated_at])).result;
  assert.equal(changedLifecycle.ok, false);
  assert.equal(changedLifecycle.error, "conflict");
  const interventionReplay = (await one("select public.beevo_admin_subscription_intervention($1::uuid,'extend',$2::timestamptz,'Extend for tested renewal',true,$3::timestamptz,'corr-2','admin-key-2') as result", [sub1.id, newEnd, sub1.updated_at])).result;
  assert.equal(interventionReplay.ok, true);
  assert.equal(interventionReplay.audit.correlation_id, "corr-2");
  const retryReplay = (await one("select public.beevo_admin_job_retry($1::uuid,$2::timestamptz,'Retry safe worker test',true,'corr-3','admin-key-3') as result", [job.id, job.updated_at])).result;
  assert.equal(retryReplay.ok, true);
  assert.equal(retryReplay.audit.correlation_id, "corr-3");
  assert.equal((await one("select count(*)::int as count from public.admin_audit_events")).count, 3);

  // Two seller identities cannot read or mutate each other's records, and an
  // unverified Auth identity cannot use seller RPCs.
  await role("authenticated", U1);
  assert.equal((await one("select count(*)::int as count from public.sellers")).count, 1);
  assert.equal((await one("select count(*)::int as count from public.stores")).count, 1);
  assert.equal((await one("select count(*)::int as count from public.orders")).count, 1);
  await assert.rejects(q("select public.beevo_save_onboarding_draft($1::uuid,'{}'::jsonb,null::bigint)", [seller2]));
  await assert.rejects(q("update public.sellers set lifecycle_status='suspended' where id=$1", [seller1]));
  await assert.rejects(q("update public.stores set seller_id=$1 where id=$2", [seller2, store1]));
  await role("authenticated", UNVERIFIED);
  await assert.rejects(q("select public.beevo_save_onboarding_draft($1::uuid,'{}'::jsonb,null::bigint)", [unverifiedSeller]));

  // Seller RPCs own validated writes and preserve tenant boundaries. The
  // disposable Auth stub stands in for Supabase Auth, not for a live grant.
  // Reactivate the second fixture identity after the admin suspension case.
  await role("postgres");
  await q("update public.sellers set lifecycle_status='active' where id=$1", [seller2]);
  await q("update public.stores set lifecycle_status='active' where seller_id=$1", [seller2]);
  await role("authenticated", U1);
  const categoryPayload = JSON.stringify({ name: "Seller category", slug: "seller-category", description: "Physical goods", position: 0 });
  const categorySaved = (await one("select public.beevo_save_seller_category($1::uuid,null::uuid,$2::jsonb,$3::text,$4::text) as result", [seller1, categoryPayload, "category-key-1", "a".repeat(64)])).result;
  assert.equal(categorySaved.ok, true);
  const categoryId = categorySaved.categoryId;
  const categoryReplay = (await one("select public.beevo_save_seller_category($1::uuid,null::uuid,$2::jsonb,$3::text,$4::text) as result", [seller1, categoryPayload, "category-key-1", "a".repeat(64)])).result;
  assert.equal(categoryReplay.replayed, true);
  assert.equal(categoryReplay.categoryId, categoryId);
  await assert.rejects(q("insert into public.products (store_id,name,slug,price_minor) values ($1,'Blocked','blocked',100)", [store1]));

  const discountPayload = JSON.stringify({
    code: "TEN", name: "Ten percent test", ruleDescription: "Bounded test rule", scope: "products",
    targetIds: [{ id: product1 }], discountType: "percent", discountValue: 10,
    startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + 86400000).toISOString(),
    usageLimit: 2, active: true,
  });
  const discountSaved = (await one("select public.beevo_save_seller_discount($1::uuid,null::uuid,$2::jsonb,$3::text,$4::text) as result", [seller1, discountPayload, "discount-key-1", "b".repeat(64)])).result;
  assert.equal(discountSaved.ok, true);
  const discountId = discountSaved.discountId;
  await role("authenticated", U2);
  const crossTenantDiscount = (await one("select public.beevo_save_seller_discount($1::uuid,null::uuid,$2::jsonb,$3::text,$4::text) as result", [seller2, JSON.stringify({ ...JSON.parse(discountPayload), code: "OTHER" }), "discount-key-2", "c".repeat(64)])).result;
  assert.equal(crossTenantDiscount.ok, false);
  assert.equal(crossTenantDiscount.error, "invalid_request");
  await role("authenticated", U1);

  await role("service_role");
  const discountCheckout = [
    "seller-one", JSON.stringify([{ productId: product1, variantId: variant1, quantity: 2 }]),
    JSON.stringify(customer), "discount-checkout-1", "d".repeat(64), "e".repeat(64), "BEV-DDDDDDDDDDDD", "TEN",
  ];
  const discountCheckoutSql = "select public.beevo_checkout_intent($1::text,$2::jsonb,$3::jsonb,$4::text,$5::text,$6::text,$7::text,$8::text) as result";
  const discounted = (await one(discountCheckoutSql, discountCheckout)).result;
  assert.equal(discounted.ok, true);
  assert.equal(discounted.discount_amount_minor, 200);
  assert.equal(discounted.total_minor, 1800);
  const discountedReplay = (await one(discountCheckoutSql, discountCheckout)).result;
  assert.equal(discountedReplay.replayed, true);
  assert.equal(discountedReplay.discount_amount_minor, 200);
  assert.equal((await one("select usage_count from public.seller_discounts where id=$1", [discountId])).usage_count, 1);
  assert.equal((await one("select total_minor from public.orders where id=$1", [discounted.order_id])).total_minor, 1800);

  // Reusing the same key with a different discount must conflict rather than
  // replaying or creating a second order. The discount is part of the durable
  // idempotency fingerprint, even when the outer request hash is unchanged.
  await role("postgres");
  await q(`insert into public.seller_discounts
    (store_id,code,name,scope,discount_type,discount_value,starts_at,ends_at,usage_limit)
    values ($1,'TWENTY','Twenty percent test','products','percent',20,now()-interval '1 minute',now()+interval '1 day',2)`, [store1]);
  await q("insert into public.seller_discount_targets (discount_id,target_type,target_id) select id,'product',$2 from public.seller_discounts where store_id=$1 and code='TWENTY'", [store1, product1]);
  await role("service_role");
  const changedDiscount = (await one(discountCheckoutSql, [...discountCheckout.slice(0, 7), "TWENTY"])).result;
  assert.equal(changedDiscount.ok, false);
  assert.equal(changedDiscount.error, "conflict");
  assert.equal((await one("select count(*)::int as count from public.orders")).count, 2);

  await role("postgres");
  await q("update public.seller_discounts set usage_limit=1 where id=$1", [discountId]);
  await role("service_role");
  const beforeLimitedCheckout = (await one("select count(*)::int as count from public.orders")).count;
  const limited = (await one(discountCheckoutSql, [...discountCheckout.slice(0, 3), "discount-checkout-2", ...discountCheckout.slice(4, 6), "BEV-EEEEEEEEEEEE", "TEN"])).result;
  assert.equal(limited.ok, false);
  assert.equal((await one("select count(*)::int as count from public.orders")).count, beforeLimitedCheckout);

  // Fixed discounts are INR in the seller contract and paise in durable order
  // rows. This checkout verifies the conversion and the derived total.
  await role("authenticated", U1);
  const fixedPayload = JSON.stringify({
    code: "FIXED", name: "Fixed INR test", ruleDescription: "Bounded fixed test", scope: "products",
    targetIds: [{ id: product1 }], discountType: "fixed", discountValue: 2.5,
    startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + 86400000).toISOString(),
    usageLimit: 2, active: true,
  });
  const fixedSaved = (await one("select public.beevo_save_seller_discount($1::uuid,null::uuid,$2::jsonb,$3::text,$4::text) as result", [seller1, fixedPayload, "fixed-discount-key", "d".repeat(64)])).result;
  assert.equal(fixedSaved.ok, true);
  await role("service_role");
  const fixedCheckout = [
    "seller-one", JSON.stringify([{ productId: product1, variantId: variant1, quantity: 2 }]),
    JSON.stringify(customer), "fixed-checkout-1", "1".repeat(64), "2".repeat(64), "BEV-FFFFFFFFFFFF", "FIXED",
  ];
  const fixed = (await one(discountCheckoutSql, fixedCheckout)).result;
  assert.equal(fixed.ok, true);
  assert.equal(fixed.discount_amount_minor, 250);
  assert.equal(fixed.total_minor, 1750);
  assert.equal((await one("select total_minor from public.orders where id=$1", [fixed.order_id])).total_minor, 1750);

  await role("authenticated", U1);
  const stockBeforeConfirmation = (await one("select stock from public.product_variants where id=$1", [variant1])).stock;
  const statusSql = "select public.beevo_seller_order_status($1::uuid,$2::uuid,$3::text,$4::text,$5::text) as result";
  const confirmed = (await one(statusSql, [created.order_id, seller1, "confirmed", "Confirmed by owner", "status-key-1"])).result;
  assert.equal(confirmed.ok, true);
  const confirmedReplay = (await one(statusSql, [created.order_id, seller1, "confirmed", "Confirmed by owner", "status-key-1"])).result;
  assert.equal(confirmedReplay.ok, true);
  assert.equal((await one("select count(*)::int as count from public.seller_order_status_history where order_id=$1", [created.order_id])).count, 2);
  assert.equal((await one("select seller_status from public.orders where id=$1", [created.order_id])).seller_status, "confirmed");
  assert.equal((await one("select status from public.orders where id=$1", [created.order_id])).status, "seller_confirmed");
  assert.equal((await one("select status from public.inventory_reservations where order_id=$1", [created.order_id])).status, "confirmed");
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeConfirmation);
  assert.equal((await one(statusSql, [created.order_id, seller1, "processing", "Packing", "status-key-2"])).result.ok, true);
  assert.equal((await one(statusSql, [created.order_id, seller1, "completed", "Handed off", "status-key-3"])).result.ok, true);
  assert.equal((await one("select seller_status from public.orders where id=$1", [created.order_id])).seller_status, "completed");
  assert.equal((await one("select status from public.orders where id=$1", [created.order_id])).status, "seller_confirmed");
  await role("authenticated", U2);
  const crossTenantStatus = (await one(statusSql, [created.order_id, seller2, "cancelled", "Not the owner", "status-key-4"])).result;
  assert.equal(crossTenantStatus.ok, false);
  assert.equal(crossTenantStatus.error, "not_found");
  await assert.rejects(q("insert into public.platform_subscription_orders (seller_id,plan_id,provider_order_id,amount_minor) values ($1,'month','order_forbidden',29900)", [seller2]));
  await assert.rejects(q("select public.beevo_admin_job_retry($1::uuid,$2::timestamptz,'Not an administrator',true,'corr-forbidden','forbidden-key')", [job.id, job.updated_at]));

  // Service-role-only admin recovery attaches a provider-verified order, can
  // reconcile a fetched captured payment, and replays only the identical request.
  await role("service_role");
  const recoverySql = "select public.beevo_admin_reconcile_subscription_order($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::text,$7::timestamptz,$8::text,$9::boolean,$10::text,$11::text,$12::text) as result";
  const recoveryOrder = async (plan: string, amount: number): Promise<{ id: string; updated_at: string }> => await one("insert into public.platform_subscription_orders (seller_id,plan_id,amount_minor,status) values ($1,$2,$3,'reconciliation') returning id,updated_at", [seller2, plan, amount]) as { id: string; updated_at: string };
  const recoveryCall = (order: { id: string; updated_at: string }, providerOrder: string, providerStatus: string | null, paymentId: string | null, paymentStatus: string | null, key: string, hash: string, correlation: string) => one(recoverySql, [UA, order.id, providerOrder, providerStatus, paymentId, paymentStatus, order.updated_at, "Provider dashboard recovery verified by operations", true, correlation, key, hash]).then((row) => row.result);

  const attachmentOrder = await recoveryOrder("month", 29900);
  const attachmentParams = [attachmentOrder, "order_admin_attachment", "created", null, null, "admin-recovery-a", "6".repeat(64), "corr-recovery-a"] as const;
  const attachment = await recoveryCall(...attachmentParams);
  assert.equal(attachment.ok, true);
  assert.equal(attachment.order.provider_order_id, "order_admin_attachment");
  assert.equal(attachment.order.status, "pending");
  assert.equal(attachment.audit.actor_auth_user_id, UA);
  const attachmentReplay = await recoveryCall(...attachmentParams);
  assert.equal(attachmentReplay.audit.id, attachment.audit.id);
  const changedRecovery = await recoveryCall(attachmentOrder, "order_admin_attachment", "created", null, null, "admin-recovery-a", "7".repeat(64), "corr-recovery-a");
  assert.equal(changedRecovery.error, "conflict");

  const capturedOrder = await recoveryOrder("quarter", 79900);
  const capturedParams = [capturedOrder, "order_admin_captured", "paid", "pay_admin_captured", "captured", "admin-recovery-b", "8".repeat(64), "corr-recovery-b"] as const;
  const captured = await recoveryCall(...capturedParams);
  assert.equal(captured.ok, true);
  assert.equal(captured.order.status, "verified");
  assert.equal(captured.order.provider_payment_id, "pay_admin_captured");
  assert.equal((await one("select status from public.platform_payment_receipts where provider_payment_id='pay_admin_captured'")).status, "verified");
  const endsAfterCapture = await one("select ends_at from public.seller_subscriptions where seller_id=$1", [seller2]);
  await recoveryCall(...capturedParams);
  const endsAfterReplay = await one("select ends_at from public.seller_subscriptions where seller_id=$1", [seller2]);
  assert.equal(new Date(endsAfterReplay.ends_at).getTime(), new Date(endsAfterCapture.ends_at).getTime());

  const inconsistentOrder = await recoveryOrder("month", 29900);
  const inconsistent = await recoveryCall(inconsistentOrder, "order_admin_inconsistent", "created", "pay_admin_inconsistent", "captured", "admin-recovery-c", "9".repeat(64), "corr-recovery-c");
  assert.equal(inconsistent.error, "invalid_request");
  const unchangedIntent = await one("select provider_order_id,status from public.platform_subscription_orders where id=$1", [inconsistentOrder.id]);
  assert.equal(unchangedIntent.provider_order_id, null);
  assert.equal(unchangedIntent.status, "reconciliation");
  assert.equal((await one("select count(*)::int as count from public.admin_audit_events where correlation_id='corr-recovery-c'")).count, 0);
  const nullPaymentStatus = await recoveryCall(inconsistentOrder, "order_admin_null_status", "created", "pay_admin_null_status", null, "admin-recovery-d", "a".repeat(64), "corr-recovery-d");
  assert.equal(nullPaymentStatus.error, "invalid_request");
  assert.equal((await one("select provider_order_id from public.platform_subscription_orders where id=$1", [inconsistentOrder.id])).provider_order_id, null);

  // Cancelling a still-new order restores exactly the reserved quantity. An
  // idempotent replay cannot restore it a second time.
  await role("authenticated", U1);
  const stockBeforeCancellation = (await one("select stock from public.product_variants where id=$1", [variant1])).stock;
  const fixedCancellation = [fixed.order_id, seller1, "cancelled", "Customer cancelled", "fixed-cancel-1"];
  assert.equal((await one(statusSql, fixedCancellation)).result.ok, true);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeCancellation + 2);
  assert.equal((await one("select status from public.inventory_reservations where order_id=$1", [fixed.order_id])).status, "cancelled");
  assert.equal((await one(statusSql, fixedCancellation)).result.ok, true);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeCancellation + 2);
  assert.equal((await one("select count(*)::int as count from public.inventory_ledger_entries r join public.inventory_reservations i on i.id=r.reservation_id where i.order_id=$1 and r.movement='cancelled_restored'", [fixed.order_id])).count, 1);

  // Expiry restores a stale reservation once and closes a fully expired order
  // with a consistent public event history. A later confirmation is rejected.
  await role("service_role");
  const expiryCheckout = [
    "seller-one", JSON.stringify([{ productId: product1, variantId: variant1, quantity: 1 }]),
    JSON.stringify(customer), "expiry-checkout-1", "ab".repeat(32), "cd".repeat(32), "BEV-999999999999",
  ];
  const expiryCreated = (await one(checkoutSql, expiryCheckout)).result;
  assert.equal(expiryCreated.ok, true);
  const stockBeforeExpiry = (await one("select stock from public.product_variants where id=$1", [variant1])).stock;
  assert.equal((await one("select public.beevo_expire_inventory_reservations(10) as result")).result.expired, 0);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeExpiry);
  await role("postgres");
  await q("update public.inventory_reservations set created_at=now()-interval '25 hours' where order_id=$1", [expiryCreated.order_id]);
  await role("service_role");
  const expiryResult = (await one("select public.beevo_expire_inventory_reservations(10) as result")).result;
  assert.equal(expiryResult.expired, 1);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeExpiry + 1);
  assert.equal((await one("select status from public.inventory_reservations where order_id=$1", [expiryCreated.order_id])).status, "expired");
  assert.equal((await one("select status,seller_status from public.orders where id=$1", [expiryCreated.order_id])).status, "cancelled");
  assert.equal((await one("select seller_status from public.orders where id=$1", [expiryCreated.order_id])).seller_status, "cancelled");
  assert.equal((await one("select type from public.order_events where order_id=$1 order by at desc limit 1", [expiryCreated.order_id])).type, "cancelled");
  assert.equal((await one("select public.beevo_expire_inventory_reservations(10) as result")).result.expired, 0);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, stockBeforeExpiry + 1);
  assert.equal((await one("select count(*)::int as count from public.inventory_ledger_entries r join public.inventory_reservations i on i.id=r.reservation_id where i.order_id=$1 and r.movement='expired_restored'", [expiryCreated.order_id])).count, 1);
  await role("authenticated", U1);
  const expiredConfirmation = (await one(statusSql, [expiryCreated.order_id, seller1, "confirmed", "Too late", "expiry-status-1"])).result;
  assert.equal(expiredConfirmation.error, "conflict");

  // A partially expired multi-item order cannot be confirmed. Cancellation
  // restores only the still-active reservation, never the expired one twice.
  await role("postgres");
  await q("insert into public.products (store_id,name,slug,price_minor,stock,publication_status) values ($1,'Expiry Second Product','expiry-second-product',500,10,'published')", [store1]);
  const secondExpiryProduct = await one("select id from public.products where store_id=$1 and slug='expiry-second-product'", [store1]);
  const secondExpiryVariant = await one("select id from public.product_variants where product_id=$1", [secondExpiryProduct.id]);
  await role("service_role");
  const partialExpiryCheckout = [
    "seller-one", JSON.stringify([
      { productId: product1, variantId: variant1, quantity: 1 },
      { productId: secondExpiryProduct.id, variantId: secondExpiryVariant.id, quantity: 1 },
    ]),
    JSON.stringify(customer), "partial-expiry-checkout-1", "ef".repeat(32), "12".repeat(32), "BEV-888888888888",
  ];
  const partialExpiryOrder = (await one(checkoutSql, partialExpiryCheckout)).result;
  assert.equal(partialExpiryOrder.ok, true);
  const partialStocks = {
    first: (await one("select stock from public.product_variants where id=$1", [variant1])).stock,
    second: (await one("select stock from public.product_variants where id=$1", [secondExpiryVariant.id])).stock,
  };
  await role("postgres");
  await q("update public.inventory_reservations set created_at=now()-interval '25 hours' where order_id=$1 and variant_id=$2", [partialExpiryOrder.order_id, variant1]);
  await role("service_role");
  assert.equal((await one("select public.beevo_expire_inventory_reservations(1) as result")).result.expired, 1);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, partialStocks.first + 1);
  assert.equal((await one("select stock from public.product_variants where id=$1", [secondExpiryVariant.id])).stock, partialStocks.second);
  assert.equal((await one("select seller_status from public.orders where id=$1", [partialExpiryOrder.order_id])).seller_status, "new");
  await role("authenticated", U1);
  assert.equal((await one(statusSql, [partialExpiryOrder.order_id, seller1, "confirmed", "Blocked", "partial-expiry-status-1"])).result.error, "conflict");
  assert.equal((await one(statusSql, [partialExpiryOrder.order_id, seller1, "cancelled", "Review complete", "partial-expiry-status-2"])).result.ok, true);
  assert.equal((await one("select stock from public.product_variants where id=$1", [variant1])).stock, partialStocks.first + 1);
  assert.equal((await one("select stock from public.product_variants where id=$1", [secondExpiryVariant.id])).stock, partialStocks.second + 1);
  assert.equal((await one("select count(*)::int as count from public.inventory_ledger_entries r join public.inventory_reservations i on i.id=r.reservation_id where i.order_id=$1 and r.movement='expired_restored'", [partialExpiryOrder.order_id])).count, 1);
  assert.equal((await one("select count(*)::int as count from public.inventory_ledger_entries r join public.inventory_reservations i on i.id=r.reservation_id where i.order_id=$1 and r.movement='cancelled_restored'", [partialExpiryOrder.order_id])).count, 1);

  // Verified identity alone is not commerce entitlement. Expired subscriptions
  // can still recover through account/subscription flows, but cannot execute a
  // seller commerce RPC until the subscription is active again.
  await role("authenticated", U1);
  assert.equal((await one("select count(*)::int as n from public.orders where id=$1", [created.order_id])).n, 1);
  assert.equal((await one("select count(*)::int as n from public.products where id=$1", [product1])).n, 1);
  await role("postgres");
  await q("update public.seller_subscriptions set status='expired', ends_at=now()-interval '1 day' where seller_id=$1", [seller1]);
  await role("authenticated", U1);
  assert.equal((await one("select public.beevo_is_active_seller_entitled($1::uuid) as allowed", [seller1])).allowed, false);
  for (const table of ["orders", "order_items", "order_events", "seller_order_payments", "products", "product_variants", "inventory_reservations", "inventory_ledger_entries"]) {
    assert.equal((await one(`select count(*)::int as n from public.${table}`)).n, 0, `expired seller cannot read ${table}`);
  }
  assert.equal((await one("select count(*)::int as n from public.sellers where id=$1", [seller1])).n, 1);
  assert.equal((await one("select count(*)::int as n from public.seller_subscriptions where seller_id=$1", [seller1])).n, 1);
  await assert.rejects(q("select public.beevo_save_seller_category($1::uuid,null::uuid,'{}'::jsonb,$2::text,$3::text)", [seller1, "expired-key-1", "a".repeat(64)]));
  await role("postgres");
  await q("update public.seller_subscriptions set status='active', ends_at=now()+interval '30 days' where seller_id=$1", [seller1]);
  await role("authenticated", U1);
  assert.equal((await one("select public.beevo_is_active_seller_entitled($1::uuid) as allowed", [seller1])).allowed, true);

  // The provider header is stored as the unique event identity; a concurrent or
  // replayed insert cannot create a second durable webhook claim.
  await role("service_role");
  const webhookRow = { provider: "razorpay", event_id: "evt_header-123", event_name: "payment.captured", payload_hash: "a".repeat(64) };
  await q("insert into public.webhook_events (provider,event_id,event_name,payload_hash) values ($1,$2,$3,$4)", [webhookRow.provider, webhookRow.event_id, webhookRow.event_name, webhookRow.payload_hash]);
  await assert.rejects(q("insert into public.webhook_events (provider,event_id,event_name,payload_hash) values ($1,$2,$3,$4)", [webhookRow.provider, webhookRow.event_id, webhookRow.event_name, webhookRow.payload_hash]));
  assert.equal((await one("select count(*)::int as count from public.webhook_events where event_id=$1", [webhookRow.event_id])).count, 1);

  // Order cookies are hashed, store/reference scoped, short-lived, and separate
  // from the one-time legacy token exchange.
  const createdOrder = await one("select reference,access_token_hash from public.orders where id=$1", [created.order_id]);
  const expiresAt = new Date(Date.now() + 3600000).toISOString();
  const createSessionSql = "select public.beevo_create_order_session($1::uuid,$2::uuid,$3::text,$4::timestamptz) as result";
  const issuedSession = (await one(createSessionSql, [created.order_id, store1, "c".repeat(64), expiresAt])).result;
  assert.equal(issuedSession.ok, true);
  const consumeSessionSql = "select public.beevo_consume_order_session($1::uuid,$2::text,$3::text) as result";
  assert.equal((await one(consumeSessionSql, [store1, "BEV-BBBBBBBBBBBB", "c".repeat(64)])).result.error, "invalid_link");
  assert.equal((await one(consumeSessionSql, [store1, createdOrder.reference, "c".repeat(64)])).result.ok, true);
  assert.equal((await one(consumeSessionSql, [store1, createdOrder.reference, "c".repeat(64)])).result.ok, true);
  const exchangeSessionSql = "select public.beevo_exchange_order_access($1::uuid,$2::text,$3::text,$4::text,$5::timestamptz) as result";
  const exchangedSession = (await one(exchangeSessionSql, [store1, createdOrder.reference, createdOrder.access_token_hash, "d".repeat(64), expiresAt])).result;
  assert.equal(exchangedSession.ok, true);
  assert.equal((await one(exchangeSessionSql, [store1, createdOrder.reference, createdOrder.access_token_hash, "e".repeat(64), expiresAt])).result.error, "invalid_link");
  assert.equal((await one("select has_function_privilege('authenticated','public.beevo_consume_order_session(uuid,text,text)','EXECUTE') as allowed")).allowed, false);
  const storedSession = await one("select exchange_token_hash,session_token_hash from public.order_access_sessions where order_id=$1", [created.order_id]);
  assert.equal(storedSession.exchange_token_hash, createdOrder.access_token_hash);
  assert.equal(storedSession.session_token_hash, "d".repeat(64));
});
