-- Master repair, step 1: active seller entitlement boundaries.
-- Apply after 20261221000005_prompt6_admin_reconciliation.sql. This migration
-- is additive at the API level: existing RPC argument and return contracts stay
-- unchanged, while commerce writes require both a verified identity and an
-- unexpired seller subscription. Account and subscription recovery RPCs remain
-- available to verified sellers so they can renew or update their profile.

create or replace function public.beevo_is_active_seller_entitled(p_seller_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.sellers s
    join auth.users u on u.id = s.auth_user_id
    join public.seller_subscriptions sub on sub.seller_id = s.id
    where s.id = p_seller_id
      and s.auth_user_id = auth.uid()
      and s.lifecycle_status = 'active'
      and u.email_confirmed_at is not null
      and sub.status in ('active', 'manual_grant')
      and sub.ends_at > now()
  );
$$;

create or replace function public.beevo_require_active_seller_entitlement(p_seller_id uuid)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if not public.beevo_is_active_seller_entitled(p_seller_id) then
    raise exception 'active seller entitlement required' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.beevo_is_active_store_owner(p_store_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.stores s
    where s.id = p_store_id
      and s.lifecycle_status = 'active'
      and public.beevo_is_active_seller_entitled(s.seller_id)
  );
$$;

-- Keep the original implementations private and wrap them without changing the
-- public RPC signatures used by the Next.js service layer.
do $$
declare
  entry record;
begin
  for entry in
    select * from (values
      ('beevo_seller_order_status', 'uuid,uuid,text,text,text'),
      ('beevo_seller_order_payment', 'uuid,uuid,bigint,text,date,text,text'),
      ('beevo_save_seller_product', 'uuid,uuid,jsonb,text,text'),
      ('beevo_save_seller_category', 'uuid,uuid,jsonb,text,text'),
      ('beevo_reorder_seller_category', 'uuid,uuid,text,text,text'),
      ('beevo_save_seller_discount', 'uuid,uuid,jsonb,text,text'),
      ('beevo_save_seller_store', 'uuid,jsonb,text,text'),
      ('beevo_attach_seller_media', 'uuid,text,uuid,jsonb,text,text')
    ) as x(name, args)
  loop
    execute format('alter function public.%s(%s) rename to %s_verified_base', entry.name, entry.args, entry.name);
    execute format('revoke all on function public.%s_verified_base(%s) from public, anon, authenticated', entry.name, entry.args);
    execute format('grant execute on function public.%s_verified_base(%s) to service_role', entry.name, entry.args);
  end loop;
end;
$$;

create function public.beevo_seller_order_status(
  p_order_id uuid, p_seller_id uuid, p_status text, p_note text, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_seller_order_status_verified_base(p_order_id, p_seller_id, p_status, p_note, p_idempotency_key);
end;
$$;

create function public.beevo_seller_order_payment(
  p_order_id uuid, p_seller_id uuid, p_amount_minor bigint, p_method text,
  p_payment_date date, p_note text, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_seller_order_payment_verified_base(p_order_id, p_seller_id, p_amount_minor, p_method, p_payment_date, p_note, p_idempotency_key);
end;
$$;

create function public.beevo_save_seller_product(
  p_seller_id uuid, p_product_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_save_seller_product_verified_base(p_seller_id, p_product_id, p_payload, p_idempotency_key, p_request_hash);
end;
$$;

create function public.beevo_save_seller_category(
  p_seller_id uuid, p_category_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_save_seller_category_verified_base(p_seller_id, p_category_id, p_payload, p_idempotency_key, p_request_hash);
end;
$$;

create function public.beevo_reorder_seller_category(
  p_seller_id uuid, p_category_id uuid, p_direction text, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_reorder_seller_category_verified_base(p_seller_id, p_category_id, p_direction, p_idempotency_key, p_request_hash);
end;
$$;

create function public.beevo_save_seller_discount(
  p_seller_id uuid, p_discount_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_save_seller_discount_verified_base(p_seller_id, p_discount_id, p_payload, p_idempotency_key, p_request_hash);
end;
$$;

create function public.beevo_save_seller_store(
  p_seller_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  return public.beevo_save_seller_store_verified_base(p_seller_id, p_payload, p_idempotency_key, p_request_hash);
end;
$$;

-- Avatar/profile media remains a verified-account operation. Product and store
-- logo media are commerce writes and require active entitlement as well.
create function public.beevo_attach_seller_media(
  p_seller_id uuid, p_kind text, p_target_id uuid, p_payload jsonb,
  p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_kind in ('product', 'store_logo') then
    perform public.beevo_require_active_seller_entitlement(p_seller_id);
  else
    perform public.beevo_require_verified_seller(p_seller_id);
  end if;
  return public.beevo_attach_seller_media_verified_base(p_seller_id, p_kind, p_target_id, p_payload, p_idempotency_key, p_request_hash);
end;
$$;

revoke all on function public.beevo_seller_order_status(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.beevo_seller_order_status(uuid,uuid,text,text,text) to authenticated, service_role;
revoke all on function public.beevo_seller_order_payment(uuid,uuid,bigint,text,date,text,text) from public, anon;
grant execute on function public.beevo_seller_order_payment(uuid,uuid,bigint,text,date,text,text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_product(uuid,uuid,jsonb,text,text) from public, anon;
grant execute on function public.beevo_save_seller_product(uuid,uuid,jsonb,text,text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_category(uuid,uuid,jsonb,text,text) from public, anon;
grant execute on function public.beevo_save_seller_category(uuid,uuid,jsonb,text,text) to authenticated, service_role;
revoke all on function public.beevo_reorder_seller_category(uuid,uuid,text,text,text) from public, anon;
grant execute on function public.beevo_reorder_seller_category(uuid,uuid,text,text,text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_discount(uuid,uuid,jsonb,text,text) from public, anon;
grant execute on function public.beevo_save_seller_discount(uuid,uuid,jsonb,text,text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_store(uuid,jsonb,text,text) from public, anon;
grant execute on function public.beevo_save_seller_store(uuid,jsonb,text,text) to authenticated, service_role;
revoke all on function public.beevo_attach_seller_media(uuid,text,uuid,jsonb,text,text) from public, anon;
grant execute on function public.beevo_attach_seller_media(uuid,text,uuid,jsonb,text,text) to authenticated, service_role;

revoke all on function public.beevo_is_active_seller_entitled(uuid) from public, anon;
grant execute on function public.beevo_is_active_seller_entitled(uuid) to authenticated, service_role;
revoke all on function public.beevo_require_active_seller_entitlement(uuid) from public, anon;
grant execute on function public.beevo_require_active_seller_entitlement(uuid) to authenticated, service_role;
revoke all on function public.beevo_is_active_store_owner(uuid) from public, anon;
grant execute on function public.beevo_is_active_store_owner(uuid) to authenticated, service_role;
