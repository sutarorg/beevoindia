-- Prompt 6 transactional RPCs and operational helpers. Apply after
-- 20261221000000_prompt6_backend.sql. No provider secrets are stored here.

create table if not exists public.admin_action_receipts (
  id uuid primary key default gen_random_uuid(),
  actor_auth_user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  action_key text not null,
  request_hash text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  unique(actor_auth_user_id, action, action_key)
);
alter table public.admin_action_receipts enable row level security;
revoke all on public.admin_action_receipts from anon, authenticated;
grant all on public.admin_action_receipts to service_role;

-- Atomic guest checkout. The first pass validates and prices every line without
-- writing; the second pass inserts the order and its snapshots in one transaction.
create or replace function public.beevo_checkout_intent(
  p_store_slug text,
  p_items jsonb,
  p_customer jsonb,
  p_idempotency_key text,
  p_request_hash text,
  p_access_token_hash text,
  p_reference text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_seller public.sellers%rowtype;
  v_existing public.orders%rowtype;
  v_order_id uuid := gen_random_uuid();
  v_item jsonb;
  v_line jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_seen jsonb := '{}'::jsonb;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_product_id_text text;
  v_variant_id_text text;
  v_product_id uuid;
  v_variant_id uuid;
  v_quantity_text text;
  v_quantity integer;
  v_unit_price bigint;
  v_stock integer;
  v_track boolean;
  v_name text;
  v_variant_label text;
  v_image_id uuid;
  v_subtotal bigint := 0;
  v_position integer := 0;
  v_handoff text;
  v_customer jsonb;
  v_phone text;
  v_key text;
begin
  if p_store_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' or p_request_hash !~ '^[a-f0-9]{64}$' or p_reference !~ '^BEV-[A-F0-9]{12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid checkout request.');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid items.');
  end if;
  if p_access_token_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid access token hash.');
  end if;
  if p_customer is null or jsonb_typeof(p_customer) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid customer details.');
  end if;
  v_phone := regexp_replace(coalesce(p_customer->>'phone', ''), '[\s()-]', '', 'g');
  if v_phone ~ '^[+]91[6-9][0-9]{9}$' then v_phone := substr(v_phone, 4); end if;
  if v_phone ~ '^91[6-9][0-9]{9}$' then v_phone := substr(v_phone, 3); end if;
  if char_length(coalesce(p_customer->>'fullName', '')) not between 2 and 80
    or v_phone !~ '^[6-9][0-9]{9}$'
    or char_length(coalesce(p_customer->>'addressLine1', '')) not between 3 and 160
    or char_length(coalesce(p_customer->>'addressLine2', '')) > 160
    or char_length(coalesce(p_customer->>'locality', '')) not between 2 and 100
    or char_length(coalesce(p_customer->>'city', '')) not between 2 and 80
    or char_length(coalesce(p_customer->>'state', '')) not between 2 and 80
    or coalesce(p_customer->>'pincode', '') !~ '^[1-9][0-9]{5}$'
    or char_length(coalesce(p_customer->>'note', '')) > 500
    or (coalesce(p_customer->>'email', '') <> '' and (char_length(p_customer->>'email') > 254 or p_customer->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid customer details.');
  end if;
  v_customer := jsonb_build_object(
    'fullName', btrim(p_customer->>'fullName'), 'phone', v_phone, 'email', lower(btrim(p_customer->>'email')),
    'addressLine1', btrim(p_customer->>'addressLine1'), 'addressLine2', btrim(p_customer->>'addressLine2'),
    'locality', btrim(p_customer->>'locality'), 'city', btrim(p_customer->>'city'), 'state', btrim(p_customer->>'state'),
    'pincode', p_customer->>'pincode', 'note', btrim(p_customer->>'note')
  );
  select * into v_store from public.stores where slug = p_store_slug for update;
  if not found or v_store.publication_status <> 'published' or v_store.lifecycle_status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('checkout:' || v_store.id::text || ':' || p_idempotency_key, 0));
  select * into v_existing from public.orders where store_id = v_store.id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_hash <> p_request_hash then
      return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This idempotency key was used with different details.');
    end if;
    if v_existing.access_token_hash <> p_access_token_hash then
      return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'The original private token scope does not match.');
    end if;
    v_handoff := case when v_store.whatsapp_number ~ '^[6-9][0-9]{9}$' then 'https://wa.me/91' || v_store.whatsapp_number else null end;
    return jsonb_build_object('ok', true, 'order_id', v_existing.id, 'handoff_url', v_handoff, 'replayed', true);
  end if;
  select * into v_seller from public.sellers where id = v_store.seller_id and lifecycle_status = 'active';
  if not found or not exists (
    select 1 from public.seller_subscriptions sub
    where sub.seller_id = v_seller.id and sub.status in ('active', 'manual_grant') and sub.ends_at > now()
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.');
  end if;

  -- Pass 1: authoritative catalogue reads, stock checks, and server pricing.
  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid item.');
    end if;
    v_product_id_text := v_item->>'productId';
    v_variant_id_text := v_item->>'variantId';
    v_quantity_text := v_item->>'quantity';
    if v_product_id_text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' or (v_variant_id_text is not null and v_variant_id_text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid product or variant id.');
    end if;
    if v_quantity_text is null or v_quantity_text !~ '^[0-9]{1,2}$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid quantity.');
    end if;
    v_quantity := v_quantity_text::integer;
    if v_quantity < 1 or v_quantity > 99 then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid quantity.');
    end if;
    v_key := v_product_id_text || ':' || coalesce(v_variant_id_text, '');
    if v_seen ? v_key then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Duplicate product variants are not allowed.');
    end if;
    v_seen := v_seen || jsonb_build_object(v_key, true);
    v_product_id := v_product_id_text::uuid;
    v_variant_id := nullif(v_variant_id_text, '')::uuid;
    select * into v_product from public.products where id = v_product_id and store_id = v_store.id and publication_status = 'published' for update;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A product is not available.');
    end if;
    v_name := v_product.name;
    v_variant_label := null;
    v_unit_price := v_product.price_minor;
    v_stock := v_product.stock;
    v_track := v_product.track_inventory;
    if v_variant_id is not null then
      select * into v_variant from public.product_variants where id = v_variant_id and product_id = v_product.id and not archived for update;
      if not found then
        return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A variant is not available.');
      end if;
      v_variant_label := v_variant.label;
      v_unit_price := v_variant.price_minor;
      v_stock := v_variant.stock;
    end if;
    if v_product.out_of_stock or (v_track and (v_stock is null or v_stock < v_quantity)) then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A selected variant does not have enough stock.');
    end if;
    v_image_id := null;
    select pi.media_id into v_image_id from public.product_images pi join public.media_assets m on m.id = pi.media_id where pi.product_id = v_product.id and m.seller_id = v_store.seller_id order by pi.position limit 1;
    v_line := jsonb_build_object('product_id', v_product.id, 'variant_id', v_variant_id, 'product_name', v_name, 'variant_label', v_variant_label, 'quantity', v_quantity, 'unit_price_minor', v_unit_price, 'line_total_minor', v_unit_price * v_quantity, 'image_media_id', v_image_id, 'position', v_position);
    v_lines := v_lines || jsonb_build_array(v_line);
    v_subtotal := v_subtotal + v_unit_price * v_quantity;
    v_position := v_position + 1;
  end loop;

  -- Pass 2: durable order, blinded token hash, and initial event.
  insert into public.orders (id, store_id, reference, customer, status, subtotal_minor, access_token_hash, idempotency_key, request_hash)
  values (v_order_id, v_store.id, p_reference, v_customer, 'request_saved', v_subtotal, p_access_token_hash, p_idempotency_key, p_request_hash);
  for v_line in select value from jsonb_array_elements(v_lines) loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_label, quantity, unit_price_minor, line_total_minor, image_media_id, position)
    values (v_order_id, (v_line->>'product_id')::uuid, nullif(v_line->>'variant_id', '')::uuid, v_line->>'product_name', nullif(v_line->>'variant_label', ''), (v_line->>'quantity')::integer, (v_line->>'unit_price_minor')::bigint, (v_line->>'line_total_minor')::bigint, nullif(v_line->>'image_media_id', '')::uuid, (v_line->>'position')::integer);
  end loop;
  insert into public.order_events (order_id, type, actor) values (v_order_id, 'request_saved', 'guest_checkout');
  v_handoff := case when v_store.whatsapp_number ~ '^[6-9][0-9]{9}$' then 'https://wa.me/91' || v_store.whatsapp_number else null end;
  return jsonb_build_object('ok', true, 'order_id', v_order_id, 'handoff_url', v_handoff, 'replayed', false);
end;
$$;

-- Seller-owned order transition with an expected idempotency receipt.
create or replace function public.beevo_seller_order_status(
  p_order_id uuid,
  p_seller_id uuid,
  p_status text,
  p_note text,
  p_idempotency_key text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_current text;
  v_receipt public.seller_action_receipts%rowtype;
  v_request_hash text := p_status || '|' || coalesce(p_note, '');
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  select o.* into v_order from public.orders o join public.stores s on s.id = o.store_id where o.id = p_order_id and s.seller_id = p_seller_id for update of o;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Order not found.'); end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = 'order_status:' || p_order_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return v_receipt.response;
    end if;
  end if;
  select h.status into v_current from public.seller_order_status_history h where h.order_id = p_order_id order by h.created_at desc limit 1;
  if v_current is null then
    v_current := case v_order.status when 'cancelled' then 'cancelled' when 'seller_confirmed' then 'confirmed' else 'new' end;
  end if;
  if not (
    (v_current = 'new' and p_status in ('confirmed', 'cancelled')) or
    (v_current = 'confirmed' and p_status in ('processing', 'cancelled')) or
    (v_current = 'processing' and p_status in ('completed', 'cancelled'))
  ) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This order status transition is not allowed.');
  end if;
  insert into public.seller_order_status_history (order_id, status, note, created_by) values (p_order_id, p_status, coalesce(p_note, ''), auth.uid());
  if p_status in ('confirmed', 'cancelled') then
    update public.orders set status = case when p_status = 'cancelled' then 'cancelled' else 'seller_confirmed' end, updated_at = now() where id = p_order_id;
    insert into public.order_events (order_id, type, actor) values (p_order_id, case when p_status = 'cancelled' then 'cancelled' else 'seller_confirmed' end, 'seller');
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
    values (p_seller_id, 'order_status:' || p_order_id::text, p_idempotency_key, v_request_hash, jsonb_build_object('ok', true, 'order_id', p_order_id, 'status', p_status));
  end if;
  return jsonb_build_object('ok', true, 'order_id', p_order_id, 'status', p_status);
end;
$$;

create or replace function public.beevo_seller_order_payment(
  p_order_id uuid,
  p_seller_id uuid,
  p_amount_minor bigint,
  p_method text,
  p_payment_date date,
  p_note text,
  p_idempotency_key text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_payment public.seller_order_payments%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_request_hash text := p_amount_minor::text || '|' || p_method || '|' || p_payment_date::text || '|' || coalesce(p_note, '');
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_amount_minor <= 0 or p_method not in ('cash', 'upi', 'bank_transfer', 'other') then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid seller-reported payment.'); end if;
  select o.* into v_order from public.orders o join public.stores s on s.id = o.store_id where o.id = p_order_id and s.seller_id = p_seller_id for update of o;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Order not found.'); end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = 'order_payment:' || p_order_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'payment', v_receipt.response);
    end if;
  end if;
  insert into public.seller_order_payments (order_id, seller_id, amount_minor, method, payment_date, note, recorded_by)
  values (p_order_id, p_seller_id, p_amount_minor, p_method, p_payment_date, coalesce(p_note, ''), auth.uid()) returning * into v_payment;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
    values (p_seller_id, 'order_payment:' || p_order_id::text, p_idempotency_key, v_request_hash, to_jsonb(v_payment));
  end if;
  return jsonb_build_object('ok', true, 'payment', to_jsonb(v_payment));
end;
$$;

-- Durable contact persistence and outbox enqueue are one transaction. The
-- recipient is a constant, never a request parameter.
create or replace function public.beevo_submit_contact(
  p_name text,
  p_email text,
  p_subject text,
  p_message text,
  p_idempotency_key text,
  p_request_hash text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_contact public.contact_messages%rowtype;
  v_existing public.contact_messages%rowtype;
begin
  if char_length(coalesce(p_name, '')) not between 2 and 120
    or coalesce(p_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or char_length(coalesce(p_email, '')) > 254
    or coalesce(p_subject, '') not in ('General question', 'Account & signup', 'Plans & payments', 'Store & orders', 'Privacy & legal')
    or char_length(coalesce(p_message, '')) not between 20 and 3000
    or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$'
    or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Check the contact details.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('contact:' || p_idempotency_key, 0));
  select * into v_existing from public.contact_messages where idempotency_key = p_idempotency_key for update;
  if found then
    if v_existing.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
    return jsonb_build_object('ok', true, 'contact_id', v_existing.id, 'email_delivery', v_existing.email_delivery, 'replayed', true);
  end if;
  insert into public.contact_messages (name, email, subject, message, idempotency_key, request_hash, email_delivery)
  values (btrim(p_name), lower(btrim(p_email)), p_subject, p_message, p_idempotency_key, p_request_hash, 'queued') returning * into v_contact;
  insert into public.email_outbox (contact_id, recipient, subject, idempotency_key)
  values (v_contact.id, 'tejassutar.business@gmail.com', 'BEEVO contact: ' || p_subject, 'contact-' || v_contact.id::text);
  return jsonb_build_object('ok', true, 'contact_id', v_contact.id, 'email_delivery', 'queued', 'replayed', false);
end;
$$;

-- Fixed-window rate limiting for non-enumerating auth and private lookups.
create or replace function public.beevo_check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_row public.api_rate_limits%rowtype;
  v_retry integer;
begin
  if p_key is null or char_length(p_key) > 200 or p_limit < 1 or p_limit > 1000 or p_window_seconds < 1 or p_window_seconds > 3600 then
    return jsonb_build_object('allowed', false, 'retry_after', 60);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));
  select * into v_row from public.api_rate_limits where key = p_key for update;
  if not found or v_row.window_started_at < now() - make_interval(secs => p_window_seconds) then
    insert into public.api_rate_limits (key, window_started_at, request_count) values (p_key, now(), 1)
    on conflict (key) do update set window_started_at = now(), request_count = 1, updated_at = now();
    return jsonb_build_object('allowed', true, 'retry_after', 0);
  end if;
  if v_row.request_count >= p_limit then
    v_retry := greatest(1, ceil(extract(epoch from (v_row.window_started_at + make_interval(secs => p_window_seconds) - now()))::numeric));
    return jsonb_build_object('allowed', false, 'retry_after', v_retry);
  end if;
  update public.api_rate_limits set request_count = request_count + 1, updated_at = now() where key = p_key;
  return jsonb_build_object('allowed', true, 'retry_after', 0);
end;
$$;

-- Exact-UUID admin audit helper. The caller still performs the registry lookup;
-- this function repeats the database authorization check for every mutation.
create or replace function public.beevo_admin_audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_target_label text,
  p_reason text,
  p_before jsonb,
  p_after jsonb,
  p_correlation_id text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email text;
  v_event public.admin_audit_events%rowtype;
begin
  if not public.beevo_is_admin() then raise exception 'admin required' using errcode = '42501'; end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.admin_audit_events (actor_auth_user_id, actor_email, action, target_type, target_id, target_label, reason, before_summary, after_summary, correlation_id)
  values (auth.uid(), coalesce(v_email, ''), p_action, p_target_type, p_target_id, p_target_label, p_reason, p_before, p_after, p_correlation_id) returning * into v_event;
  return to_jsonb(v_event);
end;
$$;

create or replace function public.beevo_admin_seller_lifecycle(
  p_seller_id uuid,
  p_desired_state text,
  p_reason text,
  p_confirmation boolean,
  p_expected_updated_at timestamptz,
  p_correlation_id text,
  p_idempotency_key text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_seller public.sellers%rowtype;
  v_receipt public.admin_action_receipts%rowtype;
  v_before jsonb;
  v_request_hash text := p_desired_state || '|' || p_reason || '|' || p_expected_updated_at::text;
  v_audit jsonb;
begin
  if not public.beevo_is_admin() then raise exception 'admin required' using errcode = '42501'; end if;
  if p_desired_state is null or p_desired_state not in ('active', 'suspended', 'archived') or char_length(coalesce(p_reason, '')) < 10 or p_confirmation is not true or p_expected_updated_at is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A reason and explicit confirmation are required.');
  end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.admin_action_receipts where actor_auth_user_id = auth.uid() and action = 'seller.lifecycle:' || p_seller_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return v_receipt.response;
    end if;
  end if;
  select * into v_seller from public.sellers where id = p_seller_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Seller not found.'); end if;
  v_before := jsonb_build_object('lifecycleStatus', v_seller.lifecycle_status);
  if v_seller.updated_at <> p_expected_updated_at then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The seller changed; review the latest state.'); end if;
  update public.sellers set lifecycle_status = p_desired_state where id = p_seller_id returning * into v_seller;
  update public.stores set lifecycle_status = case when p_desired_state = 'archived' then 'archived' else p_desired_state end where seller_id = p_seller_id;
  v_audit := public.beevo_admin_audit('seller.lifecycle', 'seller', p_seller_id::text, v_seller.email, p_reason, v_before, jsonb_build_object('lifecycleStatus', p_desired_state), p_correlation_id);
  if p_idempotency_key is not null then
    insert into public.admin_action_receipts (actor_auth_user_id, action, action_key, request_hash, response)
    values (auth.uid(), 'seller.lifecycle:' || p_seller_id::text, p_idempotency_key, v_request_hash, jsonb_build_object('ok', true, 'seller', to_jsonb(v_seller), 'audit', v_audit));
  end if;
  return jsonb_build_object('ok', true, 'seller', to_jsonb(v_seller), 'audit', v_audit);
end;
$$;

create or replace function public.beevo_admin_subscription_intervention(
  p_subscription_id uuid,
  p_action text,
  p_new_ends_at timestamptz,
  p_reason text,
  p_confirmation boolean,
  p_expected_updated_at timestamptz,
  p_correlation_id text,
  p_idempotency_key text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_subscription public.seller_subscriptions%rowtype;
  v_receipt public.admin_action_receipts%rowtype;
  v_before jsonb;
  v_request_hash text := p_action || '|' || p_new_ends_at::text || '|' || p_reason || '|' || p_expected_updated_at::text;
  v_audit jsonb;
begin
  if not public.beevo_is_admin() then raise exception 'admin required' using errcode = '42501'; end if;
  if p_action is null or p_action not in ('extend', 'manual_grant') or char_length(coalesce(p_reason, '')) < 10 or p_confirmation is not true or p_expected_updated_at is null or p_new_ends_at is null or p_new_ends_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A reason and explicit confirmation are required.');
  end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.admin_action_receipts where actor_auth_user_id = auth.uid() and action = 'subscription.intervention:' || p_subscription_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return v_receipt.response;
    end if;
  end if;
  select * into v_subscription from public.seller_subscriptions where id = p_subscription_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Subscription not found.'); end if;
  v_before := jsonb_build_object('status', v_subscription.status, 'endsAt', v_subscription.ends_at);
  if v_subscription.updated_at <> p_expected_updated_at then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The subscription changed; review the latest state.'); end if;
  if p_action = 'extend' and (v_subscription.ends_at is null or p_new_ends_at <= v_subscription.ends_at) then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'An extension must move the expiry forward.'); end if;
  update public.seller_subscriptions set ends_at = p_new_ends_at, status = case when p_action = 'manual_grant' then 'manual_grant' else 'active' end, access_source = case when p_action = 'manual_grant' then 'manual_admin_grant' else access_source end where id = p_subscription_id returning * into v_subscription;
  v_audit := public.beevo_admin_audit('subscription.intervention', 'subscription', p_subscription_id::text, v_subscription.plan_id, p_reason, v_before, jsonb_build_object('status', v_subscription.status, 'endsAt', p_new_ends_at, 'accessOnly', true), p_correlation_id);
  if p_idempotency_key is not null then
    insert into public.admin_action_receipts (actor_auth_user_id, action, action_key, request_hash, response)
    values (auth.uid(), 'subscription.intervention:' || p_subscription_id::text, p_idempotency_key, v_request_hash, jsonb_build_object('ok', true, 'subscription', to_jsonb(v_subscription), 'audit', v_audit));
  end if;
  return jsonb_build_object('ok', true, 'subscription', to_jsonb(v_subscription), 'audit', v_audit);
end;
$$;

create or replace function public.beevo_admin_job_retry(
  p_job_id uuid,
  p_expected_updated_at timestamptz,
  p_reason text,
  p_confirmation boolean,
  p_correlation_id text,
  p_idempotency_key text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_job public.job_runs%rowtype;
  v_receipt public.admin_action_receipts%rowtype;
  v_request_hash text := p_expected_updated_at::text || '|' || p_reason;
  v_audit jsonb;
begin
  if not public.beevo_is_admin() then raise exception 'admin required' using errcode = '42501'; end if;
  if char_length(coalesce(p_reason, '')) < 10 or p_confirmation is not true or p_expected_updated_at is null then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A reason and explicit confirmation are required.'); end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.admin_action_receipts where actor_auth_user_id = auth.uid() and action = 'job.retry:' || p_job_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return v_receipt.response;
    end if;
  end if;
  select * into v_job from public.job_runs where id = p_job_id for update;
  if not found or v_job.status <> 'failed' or not v_job.retry_safe then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Only a failed, retry-safe job can be retried.'); end if;
  if p_expected_updated_at is null or v_job.updated_at <> p_expected_updated_at then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The job changed; review the latest state.'); end if;
  update public.job_runs set status = 'queued', started_at = now(), ended_at = null, sanitized_error = null, result = null, idempotency_key = coalesce(p_idempotency_key, idempotency_key), updated_at = now() where id = p_job_id returning * into v_job;
  v_audit := public.beevo_admin_audit('job.retry', 'job', p_job_id::text, v_job.name, p_reason, jsonb_build_object('status', 'failed'), jsonb_build_object('status', 'queued', 'sideEffectWarning', true), p_correlation_id);
  if p_idempotency_key is not null then
    insert into public.admin_action_receipts (actor_auth_user_id, action, action_key, request_hash, response)
    values (auth.uid(), 'job.retry:' || p_job_id::text, p_idempotency_key, v_request_hash, jsonb_build_object('ok', true, 'job', to_jsonb(v_job), 'audit', v_audit));
  end if;
  return jsonb_build_object('ok', true, 'job', to_jsonb(v_job), 'audit', v_audit);
end;
$$;

-- Server-side payment reconciliation. A browser signature or webhook alone is
-- never sufficient: the route must also fetch and confirm the provider payment.
-- Claim a durable subscription intent before calling Razorpay. A null provider
-- id means creation is unknown: retries must not create a second provider order.
create or replace function public.beevo_begin_subscription_order(
  p_seller_id uuid,
  p_plan_id text,
  p_idempotency_key text,
  p_request_hash text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.platform_subscription_orders%rowtype;
  v_existing public.platform_subscription_orders%rowtype;
  v_expected bigint;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_plan_id not in ('month', 'quarter', 'year') or p_request_hash !~ '^[a-f0-9]{64}$'
    or (p_idempotency_key is not null and p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid subscription order request.');
  end if;
  v_expected := case p_plan_id when 'month' then 29900 when 'quarter' then 79900 when 'year' then 249900 end;
  perform pg_advisory_xact_lock(hashtextextended('subscription-order:' || p_seller_id::text, 0));

  if p_idempotency_key is not null then
    select * into v_existing from public.platform_subscription_orders
      where seller_id = p_seller_id and idempotency_key = p_idempotency_key limit 1 for update;
    if found then
      if v_existing.request_hash is distinct from p_request_hash or v_existing.plan_id <> p_plan_id or v_existing.amount_minor <> v_expected then
        return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This idempotency key was used with different details.');
      end if;
      if v_existing.status = 'pending' and v_existing.provider_order_id is not null and v_existing.provider_payment_id is null then
        return jsonb_build_object('ok', true, 'order', to_jsonb(v_existing), 'replayed', true, 'created', false);
      end if;
      return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'The original subscription order needs reconciliation before another attempt.');
    end if;
  end if;

  -- There can be only one unresolved intent per seller while the advisory lock
  -- is held. Even an unchanged request without a key cannot create a duplicate.
  select * into v_order from public.platform_subscription_orders
    where seller_id = p_seller_id and status in ('pending', 'reconciliation')
    order by created_at desc limit 1 for update;
  if found then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'An earlier subscription order is still unresolved. Check its status before retrying.');
  end if;

  insert into public.platform_subscription_orders
    (seller_id, plan_id, provider_order_id, amount_minor, currency, status, idempotency_key, request_hash)
  values (p_seller_id, p_plan_id, null, v_expected, 'INR', 'reconciliation', p_idempotency_key, p_request_hash)
  returning * into v_order;
  return jsonb_build_object('ok', true, 'order', to_jsonb(v_order), 'replayed', false, 'created', true);
end;
$$;

create or replace function public.beevo_reconcile_subscription(
  p_seller_id uuid,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_amount_minor bigint,
  p_currency text,
  p_payment_status text,
  p_signature_verified boolean,
  p_webhook_event_id text default null
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.platform_subscription_orders%rowtype;
  v_subscription public.seller_subscriptions%rowtype;
  v_receipt public.platform_payment_receipts%rowtype;
  v_receipt_found boolean;
  v_expected bigint;
  v_months integer;
  v_state text;
  v_start timestamptz;
  v_end timestamptz;
begin
  if not p_signature_verified or p_currency <> 'INR' or p_provider_order_id !~ '^order_[A-Za-z0-9_-]+$' or p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]+$' or p_amount_minor <= 0 then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'Payment reconciliation is required.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('subscription-payment:' || p_provider_payment_id, 0));
  select * into v_order from public.platform_subscription_orders where seller_id = p_seller_id and provider_order_id = p_provider_order_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Subscription order not found.'); end if;
  v_expected := case v_order.plan_id when 'month' then 29900 when 'quarter' then 79900 when 'year' then 249900 end;
  v_months := case v_order.plan_id when 'month' then 1 when 'quarter' then 3 when 'year' then 12 end;
  if p_amount_minor <> v_expected or v_order.amount_minor <> v_expected then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'Provider amount does not match the fixed plan.');
  end if;
  select * into v_receipt from public.platform_payment_receipts where provider_payment_id = p_provider_payment_id;
  v_receipt_found := found;
  if v_receipt_found and (v_receipt.subscription_order_id <> v_order.id or v_receipt.amount_minor <> p_amount_minor or v_receipt.currency <> p_currency) then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'This provider payment is already attached to a different order.');
  end if;
  -- A verified order is a replay guard. Never extend it again or downgrade it
  -- because a stale callback arrives later.
  if v_order.status = 'verified' then
    if v_order.provider_payment_id is distinct from p_provider_payment_id or p_payment_status <> 'captured' then
      return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'The order already has a different reconciled payment.');
    end if;
    if not v_receipt_found then
      insert into public.platform_payment_receipts (subscription_order_id, provider_payment_id, amount_minor, currency, status, reconciliation_status, processed_at)
      values (v_order.id, p_provider_payment_id, p_amount_minor, p_currency, 'verified', 'complete', now()) returning * into v_receipt;
    elsif v_receipt.status <> 'verified' or v_receipt.reconciliation_status <> 'complete' then
      update public.platform_payment_receipts
      set status = 'verified', reconciliation_status = 'complete', processed_at = coalesce(processed_at, now()), updated_at = now()
      where id = v_receipt.id returning * into v_receipt;
    end if;
    select * into v_subscription from public.seller_subscriptions where seller_id = p_seller_id;
    if p_webhook_event_id is not null then
      update public.webhook_events set processed_at = now(), result = 'processed', reconciliation_status = 'complete', sanitized_failure = null where event_id = p_webhook_event_id;
    end if;
    return jsonb_build_object('ok', true, 'status', 'verified', 'order', to_jsonb(v_order), 'subscription', to_jsonb(v_subscription), 'receipt', to_jsonb(v_receipt), 'replayed', true);
  end if;
  if v_receipt_found and v_receipt.status = 'verified' then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'This payment was already reconciled; review the order before retrying.');
  end if;
  v_state := case p_payment_status when 'captured' then 'verified' when 'failed' then 'failed' when 'authorized' then 'pending' when 'created' then 'pending' when 'pending' then 'pending' else 'reconciliation' end;
  select * into v_subscription from public.seller_subscriptions where seller_id = p_seller_id for update;
  if found and v_subscription.access_source = 'manual_admin_grant' and v_subscription.provider_order_id is distinct from p_provider_order_id then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'A manual entitlement needs admin review before provider reconciliation.');
  end if;
  if v_state = 'verified' then
    v_start := now();
    if v_subscription.status in ('active', 'manual_grant') and v_subscription.ends_at is not null and v_subscription.ends_at > now() then v_start := v_subscription.ends_at; end if;
    v_end := v_start + make_interval(months => v_months);
    update public.platform_subscription_orders set status = 'verified', provider_payment_id = p_provider_payment_id, signature_verified_at = now(), entitlement_starts_at = v_start, entitlement_ends_at = v_end, updated_at = now() where id = v_order.id returning * into v_order;
    insert into public.seller_subscriptions (seller_id, plan_id, status, starts_at, ends_at, access_source, provider_order_id, manual_renewal)
    values (p_seller_id, v_order.plan_id, 'active', v_start, v_end, 'razorpay_verified', p_provider_order_id, true)
    on conflict (seller_id) do update set plan_id = excluded.plan_id, status = 'active', starts_at = excluded.starts_at, ends_at = excluded.ends_at, access_source = 'razorpay_verified', provider_order_id = excluded.provider_order_id, updated_at = now()
    returning * into v_subscription;
  else
    update public.platform_subscription_orders set status = v_state, provider_payment_id = p_provider_payment_id, updated_at = now() where id = v_order.id returning * into v_order;
    if not found then select * into v_subscription from public.seller_subscriptions where seller_id = p_seller_id; end if;
  end if;
  insert into public.platform_payment_receipts (subscription_order_id, provider_payment_id, amount_minor, currency, status, reconciliation_status, processed_at)
  values (v_order.id, p_provider_payment_id, p_amount_minor, p_currency, v_state, case when v_state = 'verified' then 'complete' else 'pending' end, case when v_state = 'verified' then now() else null end)
  on conflict (provider_payment_id) do update set status = case when public.platform_payment_receipts.status = 'verified' then 'verified' else excluded.status end, reconciliation_status = case when public.platform_payment_receipts.status = 'verified' then 'complete' else excluded.reconciliation_status end, processed_at = case when public.platform_payment_receipts.status = 'verified' then public.platform_payment_receipts.processed_at else excluded.processed_at end, updated_at = now()
  returning * into v_receipt;
  if p_webhook_event_id is not null then
    update public.webhook_events set processed_at = now(), result = 'processed', reconciliation_status = case when v_state = 'verified' then 'complete' else 'pending' end, sanitized_failure = null where event_id = p_webhook_event_id;
  end if;
  return jsonb_build_object('ok', true, 'status', v_state, 'order', to_jsonb(v_order), 'subscription', to_jsonb(v_subscription), 'receipt', to_jsonb(v_receipt), 'replayed', false);
end;
$$;

-- Service-role-only outbox claim/finish functions. They never return message
-- bodies to an administrator; the worker reads the authorized contact row.
create or replace function public.beevo_claim_email_outbox(p_limit integer)
returns setof public.email_outbox language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_limit < 1 or p_limit > 50 then raise exception 'invalid limit' using errcode = '22023'; end if;
  return query
    update public.email_outbox o set status = 'processing', attempts = o.attempts + 1, updated_at = now()
    where o.id in (select id from public.email_outbox where status in ('queued', 'failed') and (next_retry_at is null or next_retry_at <= now()) order by created_at for update skip locked limit p_limit)
    returning o.*;
end;
$$;

create or replace function public.beevo_finish_email(p_outbox_id uuid, p_status text, p_provider_message_id text, p_safe_error text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_outbox public.email_outbox%rowtype;
begin
  if p_status not in ('accepted', 'failed', 'queued') then raise exception 'invalid status' using errcode = '22023'; end if;
  update public.email_outbox set status = p_status, provider_message_id = coalesce(p_provider_message_id, provider_message_id), last_safe_error = p_safe_error, accepted_at = case when p_status = 'accepted' then now() else accepted_at end, next_retry_at = case when p_status = 'failed' then now() + make_interval(mins => least(attempts * 5, 60)) else null end, updated_at = now()
  where id = p_outbox_id returning * into v_outbox;
  update public.contact_messages set email_delivery = case when p_status = 'accepted' then 'accepted' when p_status = 'failed' then 'failed' else 'queued' end, updated_at = now() where id = v_outbox.contact_id;
  return jsonb_build_object('ok', true, 'id', v_outbox.id, 'status', v_outbox.status);
end;
$$;

-- Function privileges: public RPCs are narrow; service-role-only workers and
-- admin mutations are not executable by anon or ordinary authenticated users.
revoke all on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text) from public, anon, authenticated;
grant execute on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text) to service_role;
revoke all on function public.beevo_submit_contact(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.beevo_submit_contact(text, text, text, text, text, text) to service_role;
revoke all on function public.beevo_check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.beevo_check_rate_limit(text, integer, integer) to service_role;

revoke all on function public.beevo_seller_order_status(uuid, uuid, text, text, text) from public;
grant execute on function public.beevo_seller_order_status(uuid, uuid, text, text, text) to authenticated, service_role;
revoke all on function public.beevo_seller_order_payment(uuid, uuid, bigint, text, date, text, text) from public;
grant execute on function public.beevo_seller_order_payment(uuid, uuid, bigint, text, date, text, text) to authenticated, service_role;
revoke all on function public.beevo_admin_audit(text, text, text, text, text, jsonb, jsonb, text) from public;
grant execute on function public.beevo_admin_audit(text, text, text, text, text, jsonb, jsonb, text) to authenticated, service_role;
revoke all on function public.beevo_admin_seller_lifecycle(uuid, text, text, boolean, timestamptz, text, text) from public;
grant execute on function public.beevo_admin_seller_lifecycle(uuid, text, text, boolean, timestamptz, text, text) to authenticated, service_role;
revoke all on function public.beevo_admin_subscription_intervention(uuid, text, timestamptz, text, boolean, timestamptz, text, text) from public;
grant execute on function public.beevo_admin_subscription_intervention(uuid, text, timestamptz, text, boolean, timestamptz, text, text) to authenticated, service_role;
revoke all on function public.beevo_admin_job_retry(uuid, timestamptz, text, boolean, text, text) from public;
grant execute on function public.beevo_admin_job_retry(uuid, timestamptz, text, boolean, text, text) to authenticated, service_role;

revoke all on function public.beevo_begin_subscription_order(uuid, text, text, text) from public, anon;
grant execute on function public.beevo_begin_subscription_order(uuid, text, text, text) to authenticated, service_role;
revoke all on function public.beevo_reconcile_subscription(uuid, text, text, bigint, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.beevo_reconcile_subscription(uuid, text, text, bigint, text, text, boolean, text) to service_role;
revoke all on function public.beevo_claim_email_outbox(integer) from public, anon, authenticated;
grant execute on function public.beevo_claim_email_outbox(integer) to service_role;
revoke all on function public.beevo_finish_email(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.beevo_finish_email(uuid, text, text, text) to service_role;

-- RLS tests should run against a disposable database with two seller identities,
-- an unverified identity, a disabled admin, and an exact enabled admin UUID.
-- See docs/TEST_PLAN.md; no test records are inserted by this migration.
