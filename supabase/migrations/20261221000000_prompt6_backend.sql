-- BEEVO Prompt 6 additive backend schema.
-- Apply to a fresh Supabase project with the Supabase CLI. This migration does
-- not contain credentials, demo sellers, demo orders, or production fixtures.

create extension if not exists pgcrypto;

create or replace function public.beevo_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  name text,
  terms_accepted_at timestamptz,
  terms_version text,
  lifecycle_status text not null default 'active' check (lifecycle_status in ('active', 'suspended', 'archived')),
  notification_preferences jsonb not null default '{"newOrder":false,"orderUpdates":false,"sound":false}'::jsonb,
  avatar_media_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null unique references public.sellers(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 48 and slug not in ('clothing-preview', 'jewellery-preview', 'home-preview', 'beauty-preview')),
  display_name text not null,
  description text not null default '',
  tagline text not null default '',
  category text not null default 'other-physical',
  logo_media_id uuid,
  whatsapp_country_code text not null default '+91' check (whatsapp_country_code = '+91'),
  whatsapp_number text not null,
  business_email text not null default '',
  business_phone text not null default '',
  announcement text not null default '',
  returns_policy text not null default '',
  terms_policy text not null default '',
  shipping_policy text not null default '',
  dispatch_info text not null default '',
  delivery_info text not null default '',
  shipping_charges text not null default '',
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'archived')),
  lifecycle_status text not null default 'active' check (lifecycle_status in ('active', 'suspended', 'archived')),
  brand_primary_color text not null default '#052e21' check (brand_primary_color ~ '^#[0-9a-fA-F]{6}$'),
  brand_accent_color text not null default '#b8f135' check (brand_accent_color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.onboarding_drafts (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  version bigint not null default 1,
  payload jsonb not null default '{}'::jsonb,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_collections (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  position integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, slug)
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  storage_key text not null unique,
  bucket text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  width integer not null check (width > 0 and width <= 12000),
  height integer not null check (height > 0 and height <= 12000),
  alt text not null default '',
  upload_status text not null default 'uploaded' check (upload_status in ('pending', 'uploaded', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  collection_id uuid references public.store_collections(id) on delete set null,
  name text not null,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  details jsonb not null default '[]'::jsonb,
  sku text not null default '',
  price_minor bigint not null check (price_minor >= 0),
  compare_at_price_minor bigint,
  cost_price_minor bigint,
  currency text not null default 'INR' check (currency = 'INR'),
  track_inventory boolean not null default true,
  stock integer not null default 0 check (stock >= 0),
  out_of_stock boolean not null default false,
  size_chart text not null default '',
  attributes text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, slug)
);

create table if not exists public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  values jsonb not null default '[]'::jsonb,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  options jsonb not null default '{}'::jsonb,
  sku text not null default '',
  price_minor bigint not null check (price_minor >= 0),
  stock integer check (stock >= 0),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(product_id, label)
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  media_id uuid not null references public.media_assets(id) on delete restrict,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique(product_id, media_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  reference text not null unique check (reference ~ '^BEV-[A-F0-9]{12}$'),
  customer jsonb not null,
  status text not null default 'request_saved' check (status in ('request_saved', 'whatsapp_opened', 'message_sent', 'seller_confirmed', 'cancelled')),
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  shipping_status text not null default 'seller_confirmation_required' check (shipping_status = 'seller_confirmation_required'),
  access_token_hash text not null unique check (access_token_hash ~ '^[a-f0-9]{64}$'),
  idempotency_key text,
  request_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, idempotency_key)
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  product_name text not null,
  variant_label text,
  quantity integer not null check (quantity between 1 and 99),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  line_total_minor bigint not null check (line_total_minor >= 0),
  image_media_id uuid references public.media_assets(id) on delete set null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique(order_id, product_id, variant_id)
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  type text not null check (type in ('request_saved', 'whatsapp_opened', 'message_sent', 'seller_confirmed', 'cancelled')),
  at timestamptz not null default now(),
  actor text not null default 'system',
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.seller_order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null check (status in ('new', 'confirmed', 'processing', 'completed', 'cancelled')),
  note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.seller_order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.sellers(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  method text not null check (method in ('cash', 'upi', 'bank_transfer', 'other')),
  payment_date date not null,
  note text not null default '',
  recorded_by uuid references auth.users(id) on delete set null,
  recorded_at timestamptz not null default now()
);

create table if not exists public.seller_action_receipts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  action text not null,
  action_key text not null,
  request_hash text not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  unique(seller_id, action, action_key)
);

create table if not exists public.platform_subscription_orders (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  plan_id text not null check (plan_id in ('month', 'quarter', 'year')),
  -- Null only while a durable intent is being created. The begin RPC never
  -- returns Checkout until the provider id has been confirmed and persisted.
  provider_order_id text unique,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'pending' check (status in ('pending', 'verified', 'failed', 'expired', 'reconciliation')),
  provider_payment_id text unique,
  idempotency_key text,
  request_hash text,
  signature_verified_at timestamptz,
  entitlement_starts_at timestamptz,
  entitlement_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(seller_id, idempotency_key)
);

create table if not exists public.seller_subscriptions (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null unique references public.sellers(id) on delete cascade,
  plan_id text not null check (plan_id in ('month', 'quarter', 'year')),
  status text not null default 'pending' check (status in ('none', 'pending', 'failed', 'active', 'expired', 'reconciliation', 'manual_grant')),
  starts_at timestamptz,
  ends_at timestamptz,
  access_source text not null default 'none' check (access_source in ('none', 'razorpay_verified', 'manual_admin_grant')),
  provider_order_id text unique,
  manual_renewal boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_payment_receipts (
  id uuid primary key default gen_random_uuid(),
  subscription_order_id uuid not null references public.platform_subscription_orders(id) on delete cascade,
  provider_payment_id text not null unique,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null check (status in ('pending', 'verified', 'failed', 'reconciliation')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  reconciliation_status text not null default 'pending' check (reconciliation_status in ('not_required', 'pending', 'required', 'complete')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'closed')),
  email_delivery text not null default 'not_queued' check (email_delivery in ('not_queued', 'queued', 'processing', 'accepted', 'failed', 'not_applicable')),
  idempotency_key text unique,
  request_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null unique references public.contact_messages(id) on delete cascade,
  recipient text not null,
  subject text not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'accepted', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_retry_at timestamptz,
  last_safe_error text,
  provider_message_id text,
  accepted_at timestamptz,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null unique,
  event_name text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  result text not null default 'received' check (result in ('received', 'processed', 'rejected', 'duplicate')),
  reconciliation_status text not null default 'pending' check (reconciliation_status in ('not_required', 'pending', 'required', 'complete')),
  sanitized_failure text,
  payload_hash text not null
);

create table if not exists public.job_runs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  result text,
  sanitized_error text,
  retry_safe boolean not null default true,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'super_admin' check (role = 'super_admin'),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_auth_user_id uuid not null references auth.users(id) on delete cascade,
  actor_email text not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  target_label text not null,
  reason text not null,
  before_summary jsonb,
  after_summary jsonb,
  correlation_id text,
  occurred_at timestamptz not null default now()
);

create table if not exists public.api_rate_limits (
  key text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Updated timestamps are server-owned, never client-supplied.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['sellers', 'stores', 'onboarding_drafts', 'store_collections', 'media_assets', 'products', 'product_variants', 'orders', 'platform_subscription_orders', 'seller_subscriptions', 'platform_payment_receipts', 'contact_messages', 'email_outbox', 'job_runs', 'admin_users'] loop
    execute format('drop trigger if exists beevo_touch_%I on public.%I', table_name, table_name);
    execute format('create trigger beevo_touch_%I before update on public.%I for each row execute function public.beevo_touch_updated_at()', table_name, table_name);
  end loop;
end;
$$;

-- Every physical product starts with one explicit Standard variant. This keeps
-- guest cart identities durable without inventing a variant in the browser.
create or replace function public.beevo_default_product_variant()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.product_variants (product_id, label, options, sku, price_minor, stock)
  values (new.id, 'Standard', '{}'::jsonb, new.sku, new.price_minor, new.stock)
  on conflict (product_id, label) do nothing;
  return new;
end;
$$;

drop trigger if exists beevo_default_variant on public.products;
create trigger beevo_default_variant
after insert on public.products
for each row execute function public.beevo_default_product_variant();

-- Backfill only missing Standard variants; existing variant identities remain.
insert into public.product_variants (product_id, label, options, sku, price_minor, stock)
select p.id, 'Standard', '{}'::jsonb, p.sku, p.price_minor, p.stock
from public.products p
where not exists (select 1 from public.product_variants v where v.product_id = p.id and v.label = 'Standard')
on conflict (product_id, label) do nothing;

-- A seller profile is created by Auth, not by a browser-supplied role or flag.
create or replace function public.beevo_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.sellers (auth_user_id, email, name, terms_accepted_at, terms_version)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_user_meta_data->>'terms_accepted_at', '')::timestamptz,
    nullif(new.raw_user_meta_data->>'terms_version', '')
  )
  on conflict (auth_user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_beevo on auth.users;
create trigger on_auth_user_created_beevo
after insert on auth.users
for each row execute function public.beevo_handle_new_user();

-- Authorization helpers are security definer only to avoid recursive RLS
-- lookups. They do not grant service-role access to browsers.
create or replace function public.beevo_is_seller_owner(p_seller_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.sellers s join auth.users u on u.id = s.auth_user_id
    where s.id = p_seller_id and s.auth_user_id = auth.uid() and s.lifecycle_status = 'active' and u.email_confirmed_at is not null
  );
$$;

create or replace function public.beevo_is_store_owner(p_store_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.stores s join public.sellers seller on seller.id = s.seller_id join auth.users u on u.id = seller.auth_user_id
    where s.id = p_store_id and seller.auth_user_id = auth.uid() and seller.lifecycle_status = 'active' and s.lifecycle_status = 'active' and u.email_confirmed_at is not null
  );
$$;

create or replace function public.beevo_is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.admin_users au join auth.users u on u.id = au.auth_user_id
    where au.auth_user_id = auth.uid() and au.enabled and au.role = 'super_admin'
      and u.email_confirmed_at is not null and lower(au.email) = lower(u.email)
  );
$$;

create or replace function public.beevo_require_verified_seller(p_seller_id uuid)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.sellers s join auth.users u on u.id = s.auth_user_id
    where s.id = p_seller_id and s.auth_user_id = auth.uid() and s.lifecycle_status = 'active' and u.email_confirmed_at is not null
  ) then
    raise exception 'verified seller required' using errcode = '42501';
  end if;
end;
$$;

-- RLS is enabled on every new table. Public catalogue/order access goes through
-- narrowly scoped RPCs; private customer and provider data has no public grant.
alter table public.sellers enable row level security;
alter table public.stores enable row level security;
alter table public.onboarding_drafts enable row level security;
alter table public.store_collections enable row level security;
alter table public.media_assets enable row level security;
alter table public.products enable row level security;
alter table public.product_options enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.seller_order_status_history enable row level security;
alter table public.seller_order_payments enable row level security;
alter table public.seller_action_receipts enable row level security;
alter table public.platform_subscription_orders enable row level security;
alter table public.seller_subscriptions enable row level security;
alter table public.platform_payment_receipts enable row level security;
alter table public.contact_messages enable row level security;
alter table public.email_outbox enable row level security;
alter table public.webhook_events enable row level security;
alter table public.job_runs enable row level security;
alter table public.admin_users enable row level security;
alter table public.admin_audit_events enable row level security;
alter table public.api_rate_limits enable row level security;

create policy "sellers_read_own_or_admin" on public.sellers for select to authenticated using (auth_user_id = auth.uid() or public.beevo_is_admin());
create policy "sellers_update_own" on public.sellers for update to authenticated using (public.beevo_is_seller_owner(id)) with check (public.beevo_is_seller_owner(id));
create policy "stores_read_owner_or_admin" on public.stores for select to authenticated using (public.beevo_is_store_owner(id) or public.beevo_is_admin());
create policy "stores_insert_owner" on public.stores for insert to authenticated with check (public.beevo_is_seller_owner(seller_id));
create policy "stores_update_owner_or_admin" on public.stores for update to authenticated using (public.beevo_is_store_owner(id) or public.beevo_is_admin()) with check (public.beevo_is_store_owner(id) or public.beevo_is_admin());
create policy "drafts_read_owner" on public.onboarding_drafts for select to authenticated using (public.beevo_is_seller_owner(seller_id));
create policy "drafts_insert_owner" on public.onboarding_drafts for insert to authenticated with check (public.beevo_is_seller_owner(seller_id));
create policy "drafts_update_owner" on public.onboarding_drafts for update to authenticated using (public.beevo_is_seller_owner(seller_id)) with check (public.beevo_is_seller_owner(seller_id));
create policy "collections_read_owner_or_admin" on public.store_collections for select to authenticated using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());
create policy "collections_write_owner" on public.store_collections for all to authenticated using (public.beevo_is_store_owner(store_id)) with check (public.beevo_is_store_owner(store_id));
create policy "media_read_owner_or_admin" on public.media_assets for select to authenticated using (public.beevo_is_seller_owner(seller_id) or public.beevo_is_admin());
create policy "media_insert_owner" on public.media_assets for insert to authenticated with check (public.beevo_is_seller_owner(seller_id));
create policy "products_read_owner_or_admin" on public.products for select to authenticated using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());
create policy "products_write_owner" on public.products for all to authenticated using (public.beevo_is_store_owner(store_id)) with check (public.beevo_is_store_owner(store_id));
create policy "options_read_owner_or_admin" on public.product_options for select to authenticated using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_store_owner(p.store_id) or public.beevo_is_admin())));
create policy "options_write_owner" on public.product_options for all to authenticated using (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id))) with check (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id)));
create policy "variants_read_owner_or_admin" on public.product_variants for select to authenticated using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_store_owner(p.store_id) or public.beevo_is_admin())));
create policy "variants_write_owner" on public.product_variants for all to authenticated using (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id))) with check (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id)));
create policy "product_images_read_owner_or_admin" on public.product_images for select to authenticated using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_store_owner(p.store_id) or public.beevo_is_admin())));
create policy "product_images_write_owner" on public.product_images for all to authenticated using (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id))) with check (exists (select 1 from public.products p where p.id = product_id and public.beevo_is_store_owner(p.store_id)));
create policy "orders_read_owner_or_admin" on public.orders for select to authenticated using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());
create policy "order_items_read_owner_or_admin" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_store_owner(o.store_id) or public.beevo_is_admin())));
create policy "order_events_read_owner_or_admin" on public.order_events for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_store_owner(o.store_id) or public.beevo_is_admin())));
create policy "seller_history_read_owner_or_admin" on public.seller_order_status_history for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_store_owner(o.store_id) or public.beevo_is_admin())));
create policy "seller_payments_read_owner_or_admin" on public.seller_order_payments for select to authenticated using (public.beevo_is_seller_owner(seller_id) or public.beevo_is_admin());
create policy "action_receipts_read_owner" on public.seller_action_receipts for select to authenticated using (public.beevo_is_seller_owner(seller_id));
create policy "subscription_orders_read_owner_or_admin" on public.platform_subscription_orders for select to authenticated using (public.beevo_is_seller_owner(seller_id) or public.beevo_is_admin());
create policy "subscriptions_read_owner_or_admin" on public.seller_subscriptions for select to authenticated using (public.beevo_is_seller_owner(seller_id) or public.beevo_is_admin());
create policy "platform_receipts_read_owner_or_admin" on public.platform_payment_receipts for select to authenticated using (exists (select 1 from public.platform_subscription_orders so where so.id = subscription_order_id and (public.beevo_is_seller_owner(so.seller_id) or public.beevo_is_admin())));
create policy "contacts_read_admin" on public.contact_messages for select to authenticated using (public.beevo_is_admin());
create policy "outbox_read_admin" on public.email_outbox for select to authenticated using (public.beevo_is_admin());
create policy "webhooks_read_admin" on public.webhook_events for select to authenticated using (public.beevo_is_admin());
create policy "jobs_read_admin" on public.job_runs for select to authenticated using (public.beevo_is_admin());
create policy "registry_read_own_or_admin" on public.admin_users for select to authenticated using (auth_user_id = auth.uid() or public.beevo_is_admin());
create policy "audit_read_admin" on public.admin_audit_events for select to authenticated using (public.beevo_is_admin());

-- Remove default table privileges only for the new Prompt 6 tables, then grant
-- the smallest useful authenticated set. RLS remains the second boundary.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['sellers', 'stores', 'onboarding_drafts', 'store_collections', 'media_assets', 'products', 'product_options', 'product_variants', 'product_images', 'orders', 'order_items', 'order_events', 'seller_order_status_history', 'seller_order_payments', 'seller_action_receipts', 'platform_subscription_orders', 'seller_subscriptions', 'platform_payment_receipts', 'contact_messages', 'email_outbox', 'webhook_events', 'job_runs', 'admin_users', 'admin_audit_events', 'api_rate_limits'] loop
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
  end loop;
end;
$$;

grant select on public.sellers to authenticated;
grant update (name, notification_preferences, avatar_media_id) on public.sellers to authenticated;
grant select on public.stores to authenticated;
grant update (display_name, description, tagline, category, logo_media_id, whatsapp_country_code, whatsapp_number, business_email, business_phone, announcement, returns_policy, terms_policy, shipping_policy, dispatch_info, delivery_info, shipping_charges, publication_status, brand_primary_color, brand_accent_color) on public.stores to authenticated;
grant select on public.onboarding_drafts to authenticated;
grant select, insert, update, delete on public.store_collections to authenticated;
grant select, insert on public.media_assets to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_options to authenticated;
grant select, insert, update, delete on public.product_variants to authenticated;
grant select, insert, update, delete on public.product_images to authenticated;
grant select on public.orders, public.order_items, public.order_events, public.seller_order_status_history, public.seller_order_payments, public.seller_action_receipts, public.platform_subscription_orders, public.seller_subscriptions, public.platform_payment_receipts to authenticated;
grant select on public.contact_messages, public.email_outbox, public.webhook_events, public.job_runs, public.admin_users, public.admin_audit_events to authenticated;

-- Auth/draft RPCs. All security-definer functions use a fixed search_path and
-- repeat the verified Auth UUID check inside the database.
create or replace function public.beevo_save_onboarding_draft(p_seller_id uuid, p_payload jsonb, p_version bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  current_version bigint;
  next_version bigint;
  saved_at timestamptz;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid onboarding draft.');
  end if;
  if p_payload->'store'->'logo' is not null and jsonb_typeof(p_payload->'store'->'logo') <> 'null' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Browser-only logo data is not allowed in a durable draft.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('onboarding-draft:' || p_seller_id::text, 0));
  select version into current_version from public.onboarding_drafts where seller_id = p_seller_id for update;
  if current_version is not null then
    if p_version is null or p_version <> current_version then
      return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'A newer server draft exists. Review it before saving.');
    end if;
    next_version := current_version + 1;
    update public.onboarding_drafts
      set payload = p_payload - 'serverVersion' - 'updatedAt', version = next_version, updated_at = now()
      where seller_id = p_seller_id returning updated_at into saved_at;
  else
    if p_version is not null and p_version <> 0 then
      return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The server draft version does not match.');
    end if;
    next_version := 1;
    insert into public.onboarding_drafts (seller_id, version, payload)
    values (p_seller_id, next_version, p_payload - 'serverVersion' - 'updatedAt')
    returning updated_at into saved_at;
  end if;
  return jsonb_build_object('ok', true, 'version', next_version, 'updatedAt', saved_at);
end;
$$;

create or replace function public.beevo_check_store_slug(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'verified user required' using errcode = '42501';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) not between 3 and 48 then
    return jsonb_build_object('ok', false, 'error', 'invalid_request');
  end if;
  if p_slug in ('clothing-preview', 'jewellery-preview', 'home-preview', 'beauty-preview') then
    return jsonb_build_object('ok', true, 'available', false);
  end if;
  return jsonb_build_object('ok', true, 'available', not exists (select 1 from public.stores where slug = p_slug));
end;
$$;

create or replace function public.beevo_submit_onboarding(p_seller_id uuid, p_payload jsonb, p_version bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store_id uuid;
  v_slug text;
  v_whatsapp text;
  v_product_name text;
  v_product_description text;
  v_product_price text;
  v_product_id uuid;
  v_collection_id uuid;
  current_version bigint;
  draft_exists boolean := false;
  next_version bigint;
  v_payload jsonb;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid onboarding draft.');
  end if;
  if p_payload->'store'->'logo' is not null and jsonb_typeof(p_payload->'store'->'logo') <> 'null' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Browser-only logo data is not allowed in a durable draft.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('onboarding-submit:' || p_seller_id::text, 0));
  select version into current_version from public.onboarding_drafts where seller_id = p_seller_id for update;
  draft_exists := current_version is not null;
  if draft_exists and (p_version is null or p_version <> current_version) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'A newer server draft exists. Review it before submitting.');
  end if;
  if not draft_exists and p_version is not null and p_version <> 0 then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The server draft version does not match.');
  end if;
  if exists (select 1 from public.stores where seller_id = p_seller_id) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This seller already owns a store.');
  end if;
  v_payload := p_payload - 'serverVersion' - 'updatedAt';
  v_slug := nullif(v_payload->'store'->>'slug', '');
  if v_slug is null or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 48 or v_slug in ('clothing-preview', 'jewellery-preview', 'home-preview', 'beauty-preview') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid or reserved store slug.');
  end if;
  if exists (select 1 from public.stores where slug = v_slug) then
    return jsonb_build_object('ok', false, 'error', 'slug_taken', 'message', 'This store slug is already taken.');
  end if;
  if nullif(v_payload->'business'->>'name', '') is null
    or nullif(v_payload->'business'->>'contactName', '') is null
    or nullif(v_payload->'store'->>'displayName', '') is null
    or coalesce(v_payload->'business'->>'category', '') not in ('clothing', 'jewellery', 'handmade', 'home', 'beauty', 'food', 'other-physical')
    or coalesce(v_payload->>'plan', '') not in ('month', 'quarter', 'year') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Complete every onboarding step.');
  end if;
  v_whatsapp := regexp_replace(coalesce(v_payload->'contact'->>'whatsappNumber', ''), '[\s()+-]', '', 'g');
  if v_whatsapp ~ '^91[6-9][0-9]{9}$' then v_whatsapp := substr(v_whatsapp, 3); end if;
  if v_whatsapp !~ '^[6-9][0-9]{9}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid WhatsApp number.');
  end if;
  if coalesce(v_payload->'contact'->>'businessEmail', '') <> '' and coalesce(v_payload->'contact'->>'businessEmail', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid business email.');
  end if;
  v_product_name := nullif(v_payload->'product'->>'name', '');
  v_product_description := coalesce(v_payload->'product'->>'description', '');
  v_product_price := nullif(v_payload->'product'->>'price', '');
  if (v_product_name is null) <> (v_product_price is null) or (v_product_name is null and btrim(v_product_description) <> '') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Complete or clear the starter product fields.');
  end if;
  if v_product_price is not null then
    if v_product_price !~ '^[0-9]+([.][0-9]{1,2})?$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid product price.');
    end if;
    if v_product_price::numeric <= 0 or v_product_price::numeric > 1000000 then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid product price.');
    end if;
  end if;
  insert into public.stores (seller_id, slug, display_name, description, category, whatsapp_number, business_email, business_phone)
  values (
    p_seller_id, v_slug, v_payload->'store'->>'displayName', coalesce(v_payload->'store'->>'description', ''),
    v_payload->'business'->>'category', v_whatsapp,
    lower(coalesce(v_payload->'contact'->>'businessEmail', '')), coalesce(v_payload->'contact'->>'businessPhone', '')
  ) returning id into v_store_id;
  insert into public.store_collections (store_id, slug, name, description, position)
  values (v_store_id, 'everyday', 'Everyday products', 'Physical products from this seller.', 0) returning id into v_collection_id;
  if v_product_name is not null then
    insert into public.products (store_id, collection_id, name, slug, description, price_minor, publication_status)
    values (v_store_id, v_collection_id, v_product_name, 'starter-product', v_product_description, round((v_product_price::numeric * 100))::bigint, 'draft') returning id into v_product_id;
  end if;
  next_version := coalesce(current_version, 0) + 1;
  if draft_exists then
    update public.onboarding_drafts set payload = v_payload, accepted_at = now(), version = next_version, updated_at = now() where seller_id = p_seller_id;
  else
    insert into public.onboarding_drafts (seller_id, version, payload, accepted_at) values (p_seller_id, next_version, v_payload, now());
  end if;
  return jsonb_build_object('ok', true, 'storeId', v_store_id, 'slug', v_slug, 'productId', v_product_id, 'version', next_version);
end;
$$;

-- Function privileges for the Auth/draft boundary. The next migration adds the
-- guest checkout and operational functions.
revoke all on function public.beevo_save_onboarding_draft(uuid, jsonb, bigint) from public;
grant execute on function public.beevo_save_onboarding_draft(uuid, jsonb, bigint) to authenticated, service_role;
revoke all on function public.beevo_check_store_slug(text) from public;
grant execute on function public.beevo_check_store_slug(text) to authenticated, service_role;
revoke all on function public.beevo_submit_onboarding(uuid, jsonb, bigint) from public;
grant execute on function public.beevo_submit_onboarding(uuid, jsonb, bigint) to authenticated, service_role;
revoke all on function public.beevo_is_seller_owner(uuid) from public;
grant execute on function public.beevo_is_seller_owner(uuid) to authenticated, service_role;
revoke all on function public.beevo_is_store_owner(uuid) from public;
grant execute on function public.beevo_is_store_owner(uuid) to authenticated, service_role;
revoke all on function public.beevo_is_admin() from public;
grant execute on function public.beevo_is_admin() to authenticated, service_role;
revoke all on function public.beevo_require_verified_seller(uuid) from public;
grant execute on function public.beevo_require_verified_seller(uuid) to authenticated, service_role;

-- Guest checkout and operational RPCs are in the next additive migration.
