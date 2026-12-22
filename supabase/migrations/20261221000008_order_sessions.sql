-- Hashed, short-lived customer order sessions. Apply after inventory migration.
-- Raw access tokens and raw cookie values are never stored in this table.

create table if not exists public.order_access_sessions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  exchange_token_hash text not null check (exchange_token_hash ~ '^[a-f0-9]{64}$'),
  session_token_hash text not null unique check (session_token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  legacy_exchange_consumed_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.order_access_sessions enable row level security;
revoke all on public.order_access_sessions from anon, authenticated;
grant all on public.order_access_sessions to service_role;

-- Checkout uses this service-role-only function after its own token reconciliation.
-- Rotating the cookie on an idempotent checkout retry does not consume the legacy
-- exchange credential and never creates a second order.
create or replace function public.beevo_create_order_session(
  p_order_id uuid, p_store_id uuid, p_session_token_hash text, p_expires_at timestamptz
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_session public.order_access_sessions%rowtype;
begin
  if p_order_id is null or p_store_id is null or p_session_token_hash !~ '^[a-f0-9]{64}$' or p_expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  if exists (select 1 from public.order_access_sessions where session_token_hash = p_session_token_hash and order_id <> p_order_id) then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('order-session:' || p_order_id::text, 0));
  select * into v_order from public.orders where id = p_order_id and store_id = p_store_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_link'); end if;
  insert into public.order_access_sessions
    (order_id, store_id, exchange_token_hash, session_token_hash, expires_at)
  values (v_order.id, p_store_id, v_order.access_token_hash, p_session_token_hash, p_expires_at)
  on conflict (order_id) do update set
    store_id = excluded.store_id,
    exchange_token_hash = excluded.exchange_token_hash,
    session_token_hash = excluded.session_token_hash,
    expires_at = excluded.expires_at,
    last_used_at = null
  returning * into v_session;
  return jsonb_build_object('ok', true, 'order_id', v_session.order_id, 'store_id', v_session.store_id, 'expires_at', v_session.expires_at);
end;
$$;

-- Legacy links may exchange their original token once. The raw token is checked
-- against the order hash inside the database; only a new session hash is stored.
create or replace function public.beevo_exchange_order_access(
  p_store_id uuid, p_reference text, p_exchange_token_hash text,
  p_session_token_hash text, p_expires_at timestamptz
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_session public.order_access_sessions%rowtype;
begin
  if p_store_id is null or p_reference !~ '^BEV-[A-F0-9]{12}$'
    or p_exchange_token_hash !~ '^[a-f0-9]{64}$' or p_session_token_hash !~ '^[a-f0-9]{64}$'
    or p_expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  if exists (select 1 from public.order_access_sessions where session_token_hash = p_session_token_hash) then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('order-access:' || p_store_id::text || ':' || p_reference, 0));
  select * into v_order from public.orders o
    where o.store_id = p_store_id and o.reference = p_reference and o.access_token_hash = p_exchange_token_hash
    for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_link'); end if;
  select * into v_session from public.order_access_sessions where order_id = v_order.id for update;
  if found and v_session.legacy_exchange_consumed_at is not null then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  insert into public.order_access_sessions
    (order_id, store_id, exchange_token_hash, session_token_hash, expires_at, legacy_exchange_consumed_at)
  values (v_order.id, p_store_id, p_exchange_token_hash, p_session_token_hash, p_expires_at, now())
  on conflict (order_id) do update set
    exchange_token_hash = excluded.exchange_token_hash,
    session_token_hash = excluded.session_token_hash,
    expires_at = excluded.expires_at,
    legacy_exchange_consumed_at = now(),
    last_used_at = null
  returning * into v_session;
  return jsonb_build_object('ok', true, 'order_id', v_session.order_id, 'store_id', v_session.store_id, 'expires_at', v_session.expires_at);
end;
$$;

-- Cookie credentials are checked against store + reference + session hash. The
-- cookie may be reused until its short expiry; the raw original token is not a
-- substitute for this session credential.
create or replace function public.beevo_consume_order_session(
  p_store_id uuid, p_reference text, p_session_token_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_session public.order_access_sessions%rowtype;
begin
  if p_store_id is null or p_reference !~ '^BEV-[A-F0-9]{12}$' or p_session_token_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;
  select s.* into v_session from public.order_access_sessions s
    join public.orders o on o.id = s.order_id and o.store_id = s.store_id and o.reference = p_reference
    where s.store_id = p_store_id and s.session_token_hash = p_session_token_hash and s.expires_at > now()
    for update of s;
  if not found then return jsonb_build_object('ok', false, 'error', 'invalid_link'); end if;
  update public.order_access_sessions set last_used_at = now() where id = v_session.id;
  return jsonb_build_object('ok', true, 'order_id', v_session.order_id);
end;
$$;

revoke all on function public.beevo_create_order_session(uuid,uuid,text,timestamptz) from public, anon, authenticated;
grant execute on function public.beevo_create_order_session(uuid,uuid,text,timestamptz) to service_role;
revoke all on function public.beevo_exchange_order_access(uuid,text,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.beevo_exchange_order_access(uuid,text,text,text,timestamptz) to service_role;
revoke all on function public.beevo_consume_order_session(uuid,text,text) from public, anon, authenticated;
grant execute on function public.beevo_consume_order_session(uuid,text,text) to service_role;
