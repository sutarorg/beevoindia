-- Master repair, step 4: durable worker claims and safe inventory expiry.
-- Apply after the order-session migration. All changes are additive at the API
-- level; existing contact submission and inventory reservation contracts remain.

-- A claim lease lets a replacement worker recover an abandoned processing row.
-- The claim token prevents an older worker from finishing a newer worker's claim.
alter table public.email_outbox
  add column if not exists claim_token uuid,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists retryable boolean not null default true;

create unique index if not exists email_outbox_claim_token_idx
  on public.email_outbox (claim_token) where claim_token is not null;
create index if not exists email_outbox_claim_queue_idx
  on public.email_outbox (status, next_retry_at, created_at);

create or replace function public.beevo_claim_email_outbox(p_limit integer)
returns setof public.email_outbox language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_limit < 1 or p_limit > 50 then raise exception 'invalid limit' using errcode = '22023'; end if;
  return query
    update public.email_outbox o
    set status = 'processing',
        attempts = o.attempts + 1,
        claim_token = gen_random_uuid(),
        lease_expires_at = now() + interval '15 minutes',
        next_retry_at = null,
        updated_at = now()
    where o.id in (
      select id from public.email_outbox
      where (
        (status in ('queued', 'failed') and retryable and attempts < 20
          and (next_retry_at is null or next_retry_at <= now()))
        or (status = 'processing' and (lease_expires_at is null or lease_expires_at <= now()))
      )
      order by created_at
      for update skip locked
      limit p_limit
    )
    returning o.*;
end;
$$;

-- Finishing requires the exact claim token. Accepted delivery is terminal and
-- an identical retry is replay-safe; a stale worker cannot downgrade it.
create or replace function public.beevo_finish_email_claim(
  p_outbox_id uuid,
  p_claim_token uuid,
  p_status text,
  p_provider_message_id text,
  p_safe_error text,
  p_retryable boolean default true
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_outbox public.email_outbox%rowtype;
begin
  if p_outbox_id is null or p_claim_token is null
    or p_status not in ('accepted', 'failed', 'queued')
    or (p_status = 'accepted' and (p_provider_message_id is null or p_provider_message_id !~ '^[A-Za-z0-9_-]{1,200}$')) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request');
  end if;
  if p_retryable is null then p_retryable := true; end if;
  select * into v_outbox from public.email_outbox where id = p_outbox_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if v_outbox.claim_token is distinct from p_claim_token then
    return jsonb_build_object('ok', false, 'error', 'lease_lost');
  end if;
  if v_outbox.status = 'accepted' then
    if p_status = 'accepted' and v_outbox.provider_message_id = p_provider_message_id then
      return jsonb_build_object('ok', true, 'id', v_outbox.id, 'status', 'accepted', 'replayed', true);
    end if;
    return jsonb_build_object('ok', false, 'error', 'conflict');
  end if;
  if v_outbox.status <> 'processing' then
    if v_outbox.status = p_status and v_outbox.retryable = p_retryable then
      return jsonb_build_object('ok', true, 'id', v_outbox.id, 'status', v_outbox.status, 'replayed', true);
    end if;
    return jsonb_build_object('ok', false, 'error', 'conflict');
  end if;
  update public.email_outbox
  set status = p_status,
      retryable = p_retryable,
      lease_expires_at = null,
      provider_message_id = coalesce(p_provider_message_id, provider_message_id),
      last_safe_error = case when p_status = 'accepted' then null else left(coalesce(p_safe_error, ''), 500) end,
      accepted_at = case when p_status = 'accepted' then now() else accepted_at end,
      next_retry_at = case
        when p_status = 'failed' and p_retryable then now() + make_interval(mins => least(attempts * 5, 60))
        else null
      end,
      updated_at = now()
  where id = p_outbox_id returning * into v_outbox;
  update public.contact_messages
  set email_delivery = case
    when p_status = 'accepted' then 'accepted'
    when p_status = 'failed' then 'failed'
    else 'queued'
  end,
  updated_at = now()
  where id = v_outbox.contact_id;
  return jsonb_build_object('ok', true, 'id', v_outbox.id, 'status', v_outbox.status, 'replayed', false);
end;
$$;

-- Preserve the original service-role entry point for older operational scripts,
-- but route it through the same claim-aware state machine.
create or replace function public.beevo_finish_email(p_outbox_id uuid, p_status text, p_provider_message_id text, p_safe_error text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claim_token uuid;
begin
  select claim_token into v_claim_token from public.email_outbox where id = p_outbox_id;
  if v_claim_token is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  return public.beevo_finish_email_claim(p_outbox_id, v_claim_token, p_status, p_provider_message_id, p_safe_error, true);
end;
$$;

revoke all on function public.beevo_finish_email_claim(uuid,uuid,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.beevo_finish_email_claim(uuid,uuid,text,text,text,boolean) to service_role;
revoke all on function public.beevo_claim_email_outbox(integer) from public, anon, authenticated;
grant execute on function public.beevo_claim_email_outbox(integer) to service_role;
revoke all on function public.beevo_finish_email(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.beevo_finish_email(uuid,text,text,text) to service_role;

-- Expiry releases each reservation once. If every reservation for a still-new
-- order is closed, the order is cancelled with a matching public event/history.
-- Partial expiry leaves the order unresolved and the seller RPC below rejects
-- confirmation; cancelling it releases any remaining reservations exactly once.
create or replace function public.beevo_expire_inventory_reservations(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_reservation public.inventory_reservations%rowtype;
  v_order_id uuid;
  v_count integer := 0;
begin
  if p_limit < 1 or p_limit > 500 then raise exception 'invalid limit' using errcode = '22023'; end if;
  for v_reservation in
    select r.* from public.inventory_reservations r
    join public.orders o on o.id = r.order_id
    where r.status = 'reserved' and r.created_at <= now() - interval '30 minutes'
      and o.seller_status = 'new'
    order by r.created_at for update of r skip locked limit p_limit
  loop
    if v_reservation.stock_reserved then
      if v_reservation.variant_id is not null then
        update public.product_variants set stock = stock + v_reservation.quantity, updated_at = now() where id = v_reservation.variant_id;
      else
        update public.products set stock = stock + v_reservation.quantity, updated_at = now() where id = v_reservation.product_id;
      end if;
    end if;
    update public.inventory_reservations
      set status = 'expired', closed_at = now(), updated_at = now() where id = v_reservation.id;
    insert into public.inventory_ledger_entries
      (reservation_id, order_id, store_id, product_id, variant_id, movement, quantity)
    values (v_reservation.id, v_reservation.order_id, v_reservation.store_id, v_reservation.product_id,
      v_reservation.variant_id, 'expired_restored', v_reservation.quantity);
    v_count := v_count + 1;
  end loop;

  for v_order_id in
    select o.id from public.orders o
    where o.seller_status = 'new'
      and exists (select 1 from public.inventory_reservations r where r.order_id = o.id and r.status = 'expired')
      and not exists (select 1 from public.inventory_reservations r where r.order_id = o.id and r.status in ('reserved', 'confirmed'))
    for update of o
  loop
    update public.orders set seller_status = 'cancelled', status = 'cancelled', updated_at = now()
      where id = v_order_id and seller_status = 'new';
    if found then
      insert into public.seller_order_status_history (order_id, status, note)
      values (v_order_id, 'cancelled', 'Inventory reservation expired; order closed automatically.');
      insert into public.order_events (order_id, type, actor, metadata)
      values (v_order_id, 'cancelled', 'system', '{"reason":"inventory_reservation_expired"}'::jsonb);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'expired', v_count);
end;
$$;

-- A partially expired order must not be confirmed without its reserved stock.
-- Cancellation remains allowed and the existing trigger restores active rows.
create or replace function public.beevo_seller_order_status(
  p_order_id uuid, p_seller_id uuid, p_status text, p_note text, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  if p_status in ('confirmed', 'processing', 'completed') and exists (
    select 1 from public.inventory_reservations where order_id = p_order_id and status = 'expired'
  ) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'An expired inventory reservation requires order review. Cancel the order or create a new request.');
  end if;
  return public.beevo_seller_order_status_verified_base(p_order_id, p_seller_id, p_status, p_note, p_idempotency_key);
end;
$$;

revoke all on function public.beevo_expire_inventory_reservations(integer) from public, anon, authenticated;
grant execute on function public.beevo_expire_inventory_reservations(integer) to service_role;
revoke all on function public.beevo_seller_order_status(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.beevo_seller_order_status(uuid,uuid,text,text,text) to authenticated, service_role;
