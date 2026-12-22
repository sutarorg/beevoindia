-- Transactional inventory reservations and append-only inventory ledger.
-- Apply after 20261221000006_master_repair.sql. Existing orders are left
-- untouched; new checkout order-item inserts create their reservation atomically.

create table if not exists public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null unique references public.order_items(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 99),
  stock_reserved boolean not null,
  status text not null default 'reserved' check (status in ('reserved', 'confirmed', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique(order_id, order_item_id)
);

create table if not exists public.inventory_ledger_entries (
  id bigint generated always as identity primary key,
  reservation_id uuid not null references public.inventory_reservations(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  movement text not null check (movement in ('reserved', 'confirmed', 'cancelled_restored', 'expired_restored')),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  unique(reservation_id, movement)
);

alter table public.inventory_reservations enable row level security;
alter table public.inventory_ledger_entries enable row level security;
revoke all on public.inventory_reservations, public.inventory_ledger_entries from anon, authenticated;
grant select on public.inventory_reservations, public.inventory_ledger_entries to authenticated;
grant all on public.inventory_reservations, public.inventory_ledger_entries to service_role;
create policy "inventory_reservations_read_owner_or_admin" on public.inventory_reservations
for select to authenticated using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());
create policy "inventory_ledger_read_owner_or_admin" on public.inventory_ledger_entries
for select to authenticated using (public.beevo_is_store_owner(store_id) or public.beevo_is_admin());

create or replace function public.beevo_inventory_ledger_immutable()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  raise exception 'inventory ledger is append-only' using errcode = '42501';
end;
$$;
drop trigger if exists beevo_inventory_ledger_immutable on public.inventory_ledger_entries;
create trigger beevo_inventory_ledger_immutable before update or delete on public.inventory_ledger_entries
for each row execute function public.beevo_inventory_ledger_immutable();

-- The checkout RPC already validates and locks every catalogue row. This trigger
-- repeats the stock check under the same transaction and decrements the exact
-- product/variant row before committing the order. Any later discount or other
-- failure rolls back both the order and this stock movement.
create or replace function public.beevo_reserve_order_item()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_stock integer;
  v_reservation public.inventory_reservations%rowtype;
begin
  select * into v_order from public.orders where id = new.order_id for update;
  if not found then raise exception 'order for inventory reservation is missing' using errcode = '22023'; end if;
  if v_order.seller_status <> 'new' then
    raise exception 'inventory cannot be reserved for a closed order' using errcode = '22023';
  end if;
  select * into v_product from public.products
    where id = new.product_id and store_id = v_order.store_id for update;
  if not found then raise exception 'reserved product is missing' using errcode = '22023'; end if;
  if new.variant_id is not null then
    select * into v_variant from public.product_variants
      where id = new.variant_id and product_id = new.product_id and not archived for update;
    if not found then raise exception 'reserved variant is missing' using errcode = '22023'; end if;
    v_stock := v_variant.stock;
  else
    v_stock := v_product.stock;
  end if;
  if v_product.out_of_stock or (v_product.track_inventory and (v_stock is null or v_stock < new.quantity)) then
    raise exception 'insufficient inventory' using errcode = '22023';
  end if;
  if v_product.track_inventory then
    if new.variant_id is not null then
      update public.product_variants set stock = stock - new.quantity, updated_at = now() where id = new.variant_id;
    else
      update public.products set stock = stock - new.quantity, updated_at = now() where id = new.product_id;
    end if;
  end if;
  insert into public.inventory_reservations
    (order_id, order_item_id, store_id, product_id, variant_id, quantity, stock_reserved)
  values (new.order_id, new.id, v_order.store_id, new.product_id, new.variant_id, new.quantity, v_product.track_inventory)
  returning * into v_reservation;
  insert into public.inventory_ledger_entries
    (reservation_id, order_id, store_id, product_id, variant_id, movement, quantity)
  values (v_reservation.id, new.order_id, v_order.store_id, new.product_id, new.variant_id, 'reserved', new.quantity);
  return new;
end;
$$;
drop trigger if exists beevo_reserve_order_item on public.order_items;
create trigger beevo_reserve_order_item after insert on public.order_items
for each row execute function public.beevo_reserve_order_item();

-- Seller status changes update orders.seller_status in the existing RPC. The
-- order row lock and reservation state make confirmation/cancellation idempotent
-- even when a provider or browser retries the same transition.
create or replace function public.beevo_sync_inventory_reservation()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_reservation public.inventory_reservations%rowtype;
begin
  for v_reservation in
    select * from public.inventory_reservations where order_id = new.id for update
  loop
    if new.seller_status in ('confirmed', 'processing', 'completed') and v_reservation.status = 'reserved' then
      update public.inventory_reservations
        set status = 'confirmed', updated_at = now() where id = v_reservation.id;
      insert into public.inventory_ledger_entries
        (reservation_id, order_id, store_id, product_id, variant_id, movement, quantity)
      values (v_reservation.id, v_reservation.order_id, v_reservation.store_id, v_reservation.product_id,
        v_reservation.variant_id, 'confirmed', v_reservation.quantity);
    elsif new.seller_status = 'cancelled' and v_reservation.status in ('reserved', 'confirmed') then
      if v_reservation.stock_reserved then
        if v_reservation.variant_id is not null then
          update public.product_variants
            set stock = stock + v_reservation.quantity, updated_at = now() where id = v_reservation.variant_id;
        else
          update public.products set stock = stock + v_reservation.quantity, updated_at = now() where id = v_reservation.product_id;
        end if;
      end if;
      update public.inventory_reservations
        set status = 'cancelled', closed_at = now(), updated_at = now() where id = v_reservation.id;
      insert into public.inventory_ledger_entries
        (reservation_id, order_id, store_id, product_id, variant_id, movement, quantity)
      values (v_reservation.id, v_reservation.order_id, v_reservation.store_id, v_reservation.product_id,
        v_reservation.variant_id, 'cancelled_restored', v_reservation.quantity);
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists beevo_sync_inventory_on_order on public.orders;
create trigger beevo_sync_inventory_on_order after update of seller_status, status on public.orders
for each row execute function public.beevo_sync_inventory_reservation();

-- A bounded service-role expiry operation releases only stale, still-new
-- reservations. It never expires a confirmed order and never restores twice.
create or replace function public.beevo_expire_inventory_reservations(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_reservation public.inventory_reservations%rowtype;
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
  return jsonb_build_object('ok', true, 'expired', v_count);
end;
$$;
revoke all on function public.beevo_expire_inventory_reservations(integer) from public, anon, authenticated;
grant execute on function public.beevo_expire_inventory_reservations(integer) to service_role;
