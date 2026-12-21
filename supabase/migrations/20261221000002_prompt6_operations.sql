-- Prompt 6 seller/admin operational schema. Apply after the first two migrations.
-- No provider credentials or production fixtures are stored here.

-- Keep a queryable verification flag in sync with Auth. The authoritative check
-- for the current request still uses client.auth.getUser(); this flag is for
-- administrator listings and aggregate reporting.
alter table public.sellers add column if not exists email_verified boolean not null default false;
update public.sellers s set email_verified = u.email_confirmed_at is not null
from auth.users u where u.id = s.auth_user_id;

create or replace function public.beevo_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.sellers (auth_user_id, email, name, terms_accepted_at, terms_version, email_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_user_meta_data->>'terms_accepted_at', '')::timestamptz,
    nullif(new.raw_user_meta_data->>'terms_version', ''),
    new.email_confirmed_at is not null
  )
  on conflict (auth_user_id) do nothing;
  return new;
end;
$$;

create or replace function public.beevo_sync_seller_auth()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.sellers
    set email = coalesce(new.email, ''),
        name = coalesce(new.raw_user_meta_data->>'name', name),
        email_verified = new.email_confirmed_at is not null
    where auth_user_id = new.id;
  return new;
end;
$$;

drop trigger if exists beevo_sync_seller_auth on auth.users;
create trigger beevo_sync_seller_auth
after update of email, email_confirmed_at, raw_user_meta_data on auth.users
for each row execute function public.beevo_sync_seller_auth();

-- Seller workflow state is deliberately separate from the public order event
-- vocabulary. Processing/completed are seller states, not new customer events.
alter table public.orders add column if not exists seller_status text not null default 'new';
alter table public.orders drop constraint if exists orders_seller_status_check;
alter table public.orders add constraint orders_seller_status_check
  check (seller_status in ('new', 'confirmed', 'processing', 'completed', 'cancelled'));
update public.orders o set seller_status = case
  when o.status = 'cancelled' then 'cancelled'
  when o.status = 'seller_confirmed' then 'confirmed'
  else 'new'
end
where not exists (
  select 1 from public.seller_order_status_history h where h.order_id = o.id
);
insert into public.seller_order_status_history (order_id, status, note)
select o.id, o.seller_status, 'Initial seller state'
from public.orders o
where not exists (select 1 from public.seller_order_status_history h where h.order_id = o.id);

create or replace function public.beevo_init_seller_order_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.seller_order_status_history (order_id, status, note)
  values (new.id, new.seller_status, 'Initial seller state');
  return new;
end;
$$;
drop trigger if exists beevo_init_seller_order_status on public.orders;
create trigger beevo_init_seller_order_status
after insert on public.orders
for each row execute function public.beevo_init_seller_order_status();

-- Bounded discount rules. A rule has an explicit calculation, target scope,
-- schedule and positive usage limit; there is no unlimited/percentage ambiguity.
create table if not exists public.seller_discounts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,39}$'),
  name text not null,
  rule_description text not null default '',
  scope text not null check (scope in ('products', 'categories')),
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric not null check (discount_value > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  usage_limit integer not null check (usage_limit > 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id, code),
  check (ends_at > starts_at),
  check (usage_count <= usage_limit),
  check (discount_type <> 'percent' or discount_value <= 100)
);
create table if not exists public.seller_discount_targets (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.seller_discounts(id) on delete cascade,
  target_type text not null check (target_type in ('product', 'category')),
  target_id uuid not null,
  unique(discount_id, target_type, target_id)
);
create table if not exists public.seller_discount_usages (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.seller_discounts(id) on delete restrict,
  order_id uuid not null unique references public.orders(id) on delete restrict,
  order_reference text not null,
  discount_amount_minor bigint not null check (discount_amount_minor >= 0),
  status text not null default 'applied' check (status in ('applied', 'reversed')),
  applied_at timestamptz not null default now()
);
alter table public.orders add column if not exists discount_id uuid references public.seller_discounts(id) on delete set null;
alter table public.orders add column if not exists discount_amount_minor bigint not null default 0 check (discount_amount_minor >= 0);
alter table public.orders add column if not exists total_minor bigint;
update public.orders set total_minor = subtotal_minor - discount_amount_minor where total_minor is null;
alter table public.orders alter column total_minor set not null;
alter table public.orders add constraint orders_total_minor_check check (total_minor >= 0 and total_minor <= subtotal_minor);

-- Always derive the durable total from server-priced lines and the recorded
-- discount. In particular, do not use a zero/default total for new checkouts.
create or replace function public.beevo_order_total()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.total_minor := new.subtotal_minor - coalesce(new.discount_amount_minor, 0);
  if new.total_minor < 0 then
    raise exception 'order total cannot be negative' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists beevo_order_total on public.orders;
create trigger beevo_order_total
before insert or update of subtotal_minor, discount_amount_minor on public.orders
for each row execute function public.beevo_order_total();

alter table public.seller_discounts enable row level security;
alter table public.seller_discount_targets enable row level security;
alter table public.seller_discount_usages enable row level security;
create policy "discounts_read_owner_or_admin" on public.seller_discounts for select to authenticated
using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());
create policy "discount_targets_read_owner_or_admin" on public.seller_discount_targets for select to authenticated
using (exists (
  select 1 from public.seller_discounts d join public.stores s on s.id = d.store_id
  where d.id = discount_id and (public.beevo_is_store_owner(s.id) or public.beevo_is_admin())
));
create policy "discount_usages_read_owner_or_admin" on public.seller_discount_usages for select to authenticated
using (exists (
  select 1 from public.seller_discounts d join public.stores s on s.id = d.store_id
  where d.id = discount_id and (public.beevo_is_store_owner(s.id) or public.beevo_is_admin())
));
revoke all on public.seller_discounts, public.seller_discount_targets, public.seller_discount_usages from anon, authenticated;
grant select on public.seller_discounts, public.seller_discount_targets, public.seller_discount_usages to authenticated;
grant all on public.seller_discounts, public.seller_discount_targets, public.seller_discount_usages to service_role;

drop trigger if exists beevo_touch_seller_discounts on public.seller_discounts;
create trigger beevo_touch_seller_discounts before update on public.seller_discounts
for each row execute function public.beevo_touch_updated_at();

-- Direct browser writes are replaced by validated, transactional RPCs. Select
-- grants remain so the existing owner/admin RLS policies can serve dashboards.
revoke all on public.store_collections, public.media_assets,
  public.products, public.product_options, public.product_variants, public.product_images,
  public.stores, public.sellers from authenticated;
-- The base migration also granted column-level UPDATE privileges. Revoke those
-- explicitly; table-level REVOKE alone does not remove column privileges.
revoke update (name, notification_preferences, avatar_media_id) on public.sellers from authenticated;
revoke update (display_name, description, tagline, category, logo_media_id,
  whatsapp_country_code, whatsapp_number, business_email, business_phone,
  announcement, returns_policy, terms_policy, shipping_policy, dispatch_info,
  delivery_info, shipping_charges, publication_status, brand_primary_color,
  brand_accent_color) on public.stores from authenticated;
grant select on public.store_collections, public.media_assets,
  public.products, public.product_options, public.product_variants, public.product_images,
  public.stores, public.sellers to authenticated;

-- The RPCs below own all mutable seller records and repeat the verified Auth
-- check inside the database. Service role remains available for workers only.
