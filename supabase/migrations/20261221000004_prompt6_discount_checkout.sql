-- Atomic discount-aware guest checkout. The original RPC is retained as a
-- private base function so hash-only callers share the same transaction path.
-- A discount is applied in the same transaction as the order; failures roll back
-- the order rather than leaving an undiscounted durable request behind.

alter function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text)
  rename to beevo_checkout_intent_base;

revoke all on function public.beevo_checkout_intent_base(text, jsonb, jsonb, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.beevo_checkout_intent_base(text, jsonb, jsonb, text, text, text, text)
  to service_role;

create function public.beevo_checkout_intent(
  p_store_slug text,
  p_items jsonb,
  p_customer jsonb,
  p_idempotency_key text,
  p_request_hash text,
  p_access_token_hash text,
  p_reference text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return public.beevo_checkout_intent_base(
    p_store_slug, p_items, p_customer, p_idempotency_key, p_request_hash,
    p_access_token_hash, p_reference
  );
end;
$$;

create function public.beevo_checkout_intent(
  p_store_slug text,
  p_items jsonb,
  p_customer jsonb,
  p_idempotency_key text,
  p_request_hash text,
  p_access_token_hash text,
  p_reference text,
  p_discount_code text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_result jsonb;
  v_order_id uuid;
  v_store_id uuid;
  v_discount public.seller_discounts%rowtype;
  v_item record;
  v_eligible_subtotal bigint := 0;
  v_discount_minor bigint := 0;
  v_line_discount bigint := 0;
  v_fixed_minor bigint;
  v_code text := upper(btrim(coalesce(p_discount_code, '')));
  v_request_hash text;
begin
  if v_code = '' then
    return public.beevo_checkout_intent_base(
      p_store_slug, p_items, p_customer, p_idempotency_key, p_request_hash,
      p_access_token_hash, p_reference
    );
  end if;
  if v_code !~ '^[A-Z0-9][A-Z0-9_-]{2,39}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid discount code.');
  end if;

  -- Lock the rule and its store before creating the order. The same advisory
  -- key serializes concurrent uses of this discount and prevents overspending
  -- its positive usage limit.
  select s.id into v_store_id from public.stores s where s.slug = p_store_slug;
  if v_store_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('discount-checkout:' || v_store_id::text || ':' || v_code, 0));
  select d.* into v_discount from public.seller_discounts d
    where d.store_id = v_store_id and d.code = v_code for update;
  if not found or not v_discount.active or v_discount.starts_at > now() or v_discount.ends_at < now()
    or v_discount.usage_count >= v_discount.usage_limit then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'This discount is not currently available.');
  end if;

  -- Include the normalized discount in the durable idempotency fingerprint.
  -- The outer hash remains compatible with existing callers, while two
  -- different discount codes can never replay the same order under one key.
  v_request_hash := encode(sha256(convert_to(p_request_hash || '|' || v_code, 'UTF8')), 'hex');
  v_result := public.beevo_checkout_intent_base(
    p_store_slug, p_items, p_customer, p_idempotency_key, v_request_hash,
    p_access_token_hash, p_reference
  );
  if not coalesce((v_result->>'ok')::boolean, false) then
    return v_result;
  end if;
  v_order_id := nullif(v_result->>'order_id', '')::uuid;
  if v_order_id is null then
    raise exception 'checkout returned no order id' using errcode = '22023';
  end if;
  if coalesce((v_result->>'replayed')::boolean, false) then
    return v_result || (
      select jsonb_build_object('discount_amount_minor', o.discount_amount_minor, 'total_minor', o.total_minor)
      from public.orders o where o.id = v_order_id
    );
  end if;
  if v_order_id is null then
    raise exception 'checkout returned no order id' using errcode = '22023';
  end if;

  -- Calculate only from immutable order line snapshots and server-owned target
  -- relationships. Browser prices, totals, and shipping fields are not read.
  for v_item in
    select oi.id, oi.line_total_minor, p.id as product_id, p.collection_id
    from public.order_items oi join public.products p on p.id = oi.product_id
    where oi.order_id = v_order_id
  loop
    if exists (
      select 1 from public.seller_discount_targets t
      where t.discount_id = v_discount.id
        and ((v_discount.scope = 'products' and t.target_type = 'product' and t.target_id = v_item.product_id)
          or (v_discount.scope = 'categories' and t.target_type = 'category' and t.target_id = v_item.collection_id))
    ) then
      v_eligible_subtotal := v_eligible_subtotal + v_item.line_total_minor;
      if v_discount.discount_type = 'percent' then
        v_line_discount := round(v_item.line_total_minor::numeric * v_discount.discount_value / 100)::bigint;
        v_discount_minor := v_discount_minor + v_line_discount;
      end if;
    end if;
  end loop;
  if v_eligible_subtotal <= 0 then
    raise exception 'discount has no eligible items' using errcode = '22023', message = 'This discount does not apply to the requested items.';
  end if;
  if v_discount.discount_type = 'fixed' then
    v_fixed_minor := round(v_discount.discount_value * 100)::bigint;
    v_discount_minor := least(v_fixed_minor, v_eligible_subtotal);
  end if;
  v_discount_minor := greatest(0, least(v_discount_minor, v_eligible_subtotal));
  if v_discount_minor <= 0 then
    raise exception 'discount amount is zero' using errcode = '22023', message = 'This discount does not produce a valid reduction.';
  end if;
  if v_discount.usage_count >= v_discount.usage_limit then
    raise exception 'discount usage limit reached' using errcode = '22023', message = 'This discount usage limit has been reached.';
  end if;

  update public.seller_discounts set usage_count = usage_count + 1 where id = v_discount.id;
  insert into public.seller_discount_usages (discount_id, order_id, order_reference, discount_amount_minor)
  select v_discount.id, o.id, o.reference, v_discount_minor from public.orders o where o.id = v_order_id;
  update public.orders set discount_id = v_discount.id, discount_amount_minor = v_discount_minor where id = v_order_id;

  return v_result || jsonb_build_object(
    'discount_amount_minor', v_discount_minor,
    'total_minor', (select total_minor from public.orders where id = v_order_id)
  );
end;
$$;

revoke all on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text) from public, anon, authenticated;
revoke all on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text) to service_role;
grant execute on function public.beevo_checkout_intent(text, jsonb, jsonb, text, text, text, text, text) to service_role;

-- Older draft databases may contain the abandoned raw-token replay table.
-- No RPC references it; hashed order lookup remains the only lookup path.
drop table if exists public.order_access_tokens;
