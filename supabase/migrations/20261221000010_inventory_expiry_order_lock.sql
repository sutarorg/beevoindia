-- Lock the order before its reservations in both expiry and seller transitions.
-- This prevents confirmation racing with release and avoids inverted lock order.
-- Unconfirmed requests reserve stock for at least 24 hours, not 30 minutes.
-- Actual release depends on the operational scheduler and can occur later.
create or replace function public.beevo_expire_inventory_reservations(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order public.orders%rowtype;
  v_reservation public.inventory_reservations%rowtype;
  v_count integer := 0;
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  for v_order in
    select o.* from public.orders o
    where o.seller_status = 'new' and exists (
      select 1 from public.inventory_reservations r
      where r.order_id = o.id and r.status = 'reserved'
        and r.created_at <= now() - interval '24 hours'
    )
    order by o.created_at, o.id
    for update of o skip locked
  loop
    for v_reservation in
      select r.* from public.inventory_reservations r
      where r.order_id = v_order.id and r.status = 'reserved'
        and r.created_at <= now() - interval '24 hours'
      order by r.created_at, r.id
      for update of r
      limit (p_limit - v_count)
    loop
      if v_reservation.stock_reserved then
        if v_reservation.variant_id is not null then
          update public.product_variants set stock = stock + v_reservation.quantity, updated_at = now()
          where id = v_reservation.variant_id;
        else
          update public.products set stock = stock + v_reservation.quantity, updated_at = now()
          where id = v_reservation.product_id;
        end if;
      end if;
      update public.inventory_reservations set status = 'expired', closed_at = now(), updated_at = now()
      where id = v_reservation.id;
      insert into public.inventory_ledger_entries
        (reservation_id, order_id, store_id, product_id, variant_id, movement, quantity)
      values (v_reservation.id, v_reservation.order_id, v_reservation.store_id, v_reservation.product_id,
        v_reservation.variant_id, 'expired_restored', v_reservation.quantity);
      v_count := v_count + 1;
    end loop;

    if not exists (
      select 1 from public.inventory_reservations r
      where r.order_id = v_order.id and r.status in ('reserved', 'confirmed')
    ) then
      update public.orders set seller_status = 'cancelled', status = 'cancelled', updated_at = now()
      where id = v_order.id and seller_status = 'new';
      if found then
        insert into public.seller_order_status_history (order_id, status, note)
        values (v_order.id, 'cancelled', 'Inventory reservation expired; order closed automatically.');
        insert into public.order_events (order_id, type, actor, metadata)
        values (v_order.id, 'cancelled', 'system', '{"reason":"inventory_reservation_expired"}'::jsonb);
      end if;
    end if;
    exit when v_count >= p_limit;
  end loop;
  return jsonb_build_object('ok', true, 'expired', v_count);
end;
$$;

create or replace function public.beevo_seller_order_status(
  p_order_id uuid, p_seller_id uuid, p_status text, p_note text, p_idempotency_key text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.beevo_require_active_seller_entitlement(p_seller_id);
  -- Match the original owner-scoped RPC's lock and acquire it before inspecting
  -- reservation state. The underlying base function repeats the ownership check.
  perform 1 from public.orders o join public.stores s on s.id = o.store_id
  where o.id = p_order_id and s.seller_id = p_seller_id for update of o;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Order not found.');
  end if;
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
