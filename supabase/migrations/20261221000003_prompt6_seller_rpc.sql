-- Validated seller writes. Every function repeats verified Auth/tenant checks;
-- direct authenticated table writes were revoked in the preceding migration.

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
  if p_status not in ('new', 'confirmed', 'processing', 'completed', 'cancelled') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid order status.');
  end if;
  select o.* into v_order from public.orders o join public.stores s on s.id = o.store_id
    where o.id = p_order_id and s.seller_id = p_seller_id for update of o;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Order not found.'); end if;
  if p_idempotency_key is not null then
    if p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid idempotency key.');
    end if;
    select * into v_receipt from public.seller_action_receipts
      where seller_id = p_seller_id and action = 'order_status:' || p_order_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> v_request_hash then
        return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.');
      end if;
      return v_receipt.response;
    end if;
  end if;
  select h.status into v_current from public.seller_order_status_history h
    where h.order_id = p_order_id order by h.created_at desc limit 1;
  if v_current is null then v_current := v_order.seller_status; end if;
  if not (
    (v_current = 'new' and p_status in ('confirmed', 'cancelled')) or
    (v_current = 'confirmed' and p_status in ('processing', 'cancelled')) or
    (v_current = 'processing' and p_status in ('completed', 'cancelled'))
  ) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This order status transition is not allowed.');
  end if;
  insert into public.seller_order_status_history (order_id, status, note, created_by)
    values (p_order_id, p_status, coalesce(p_note, ''), auth.uid());
  update public.orders set seller_status = p_status,
    status = case when p_status = 'cancelled' then 'cancelled' when p_status = 'confirmed' then 'seller_confirmed' else status end,
    updated_at = now()
    where id = p_order_id;
  if p_status in ('confirmed', 'cancelled') then
    insert into public.order_events (order_id, type, actor)
      values (p_order_id, case when p_status = 'cancelled' then 'cancelled' else 'seller_confirmed' end, 'seller');
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, 'order_status:' || p_order_id::text, p_idempotency_key, v_request_hash,
        jsonb_build_object('ok', true, 'order_id', p_order_id, 'status', p_status));
  end if;
  return jsonb_build_object('ok', true, 'order_id', p_order_id, 'status', p_status);
end;
$$;

create or replace function public.beevo_save_seller_product(
  p_seller_id uuid,
  p_product_id uuid,
  p_payload jsonb,
  p_idempotency_key text,
  p_request_hash text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_product public.products%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_action text := 'product:' || coalesce(p_product_id::text, 'new');
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_slug text := btrim(coalesce(p_payload->>'slug', ''));
  v_description text := coalesce(p_payload->>'description', '');
  v_category_text text := coalesce(p_payload->>'categoryId', '');
  v_category_id uuid;
  v_price_text text := coalesce(p_payload->>'priceMinor', '0');
  v_price bigint;
  v_compare_text text := p_payload->>'compareAtPriceMinor';
  v_cost_text text := p_payload->>'costPriceMinor';
  v_compare bigint;
  v_cost bigint;
  v_stock integer;
  v_track boolean := coalesce((p_payload->>'trackInventory')::boolean, true);
  v_out boolean := coalesce((p_payload->>'outOfStock')::boolean, false);
  v_publication text := coalesce(p_payload->>'publicationStatus', 'draft');
  v_item jsonb;
  v_id_text text;
  v_id uuid;
  v_media_id uuid;
  v_image_count integer := 0;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or char_length(v_name) not between 1 and 160
    or v_publication not in ('draft', 'published', 'archived') or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid product details.');
  end if;
  if p_idempotency_key is not null and p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid idempotency key.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-product:' || p_seller_id::text || ':' || coalesce(p_product_id::text, 'new'), 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts
      where seller_id = p_seller_id and action = v_action and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then
        return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.');
      end if;
      return jsonb_build_object('ok', true, 'productId', v_receipt.response->>'productId', 'replayed', true);
    end if;
  end if;
  select * into v_store from public.stores where seller_id = p_seller_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.'); end if;
  if p_product_id is not null then
    select * into v_product from public.products where id = p_product_id and store_id = v_store.id for update;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Product not found.'); end if;
  end if;
  if v_category_text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Choose a saved category.');
  end if;
  v_category_id := v_category_text::uuid;
  if not exists (select 1 from public.store_collections where id = v_category_id and store_id = v_store.id and not archived) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Choose a saved category.');
  end if;
  if v_price_text !~ '^[0-9]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid INR price.');
  end if;
  v_price := v_price_text::bigint;
  if (v_compare_text is not null and v_compare_text !~ '^[0-9]+$') or (v_cost_text is not null and v_cost_text !~ '^[0-9]+$') then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid price.');
  end if;
  v_compare := nullif(v_compare_text, '')::bigint;
  v_cost := nullif(v_cost_text, '')::bigint;
  if (p_payload->>'stock') is not null and (p_payload->>'stock')::text !~ '^[0-9]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid stock.');
  end if;
  v_stock := coalesce((p_payload->>'stock')::integer, 0);
  if v_slug = '' then
    v_slug := trim(both '-' from lower(regexp_replace(v_name, '[^a-zA-Z0-9]+', '-', 'g')));
    if char_length(v_slug) < 3 then v_slug := 'product'; end if;
    v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 160 then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid product slug.');
  end if;
  if exists (select 1 from public.products where store_id = v_store.id and slug = v_slug and id is distinct from p_product_id) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This product slug is already used.');
  end if;
  if jsonb_typeof(coalesce(p_payload->'images', '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid product media.');
  end if;
  for v_item in select value from jsonb_array_elements(coalesce(p_payload->'images', '[]'::jsonb)) loop
    v_id_text := coalesce(v_item->>'id', '');
    if v_id_text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Upload media before saving the product.');
    end if;
    v_media_id := v_id_text::uuid;
    if not exists (select 1 from public.media_assets where id = v_media_id and seller_id = p_seller_id and upload_status = 'uploaded') then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Product media is not owned by this seller.');
    end if;
    v_image_count := v_image_count + 1;
  end loop;
  if v_publication = 'published' and (v_description = '' or v_price <= 0 or v_image_count = 0) then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Complete description, price and uploaded media before publishing.');
  end if;
  if p_product_id is null then
    insert into public.products (store_id, collection_id, name, slug, description, details, sku, price_minor,
      compare_at_price_minor, cost_price_minor, track_inventory, stock, out_of_stock, size_chart, attributes,
      seo_title, seo_description, publication_status)
    values (v_store.id, v_category_id, v_name, v_slug, v_description,
      coalesce(p_payload->'details', jsonb_build_array(coalesce(p_payload->>'attributes', ''))), coalesce(p_payload->>'sku', ''),
      v_price, v_compare, v_cost, v_track, v_stock, v_out, coalesce(p_payload->>'sizeChart', ''),
      coalesce(p_payload->>'attributes', ''), coalesce(p_payload->>'seoTitle', ''), coalesce(p_payload->>'seoDescription', ''), v_publication)
    returning * into v_product;
  else
    update public.products set collection_id = v_category_id, name = v_name, slug = v_slug, description = v_description,
      details = coalesce(p_payload->'details', jsonb_build_array(coalesce(p_payload->>'attributes', ''))),
      sku = coalesce(p_payload->>'sku', ''), price_minor = v_price, compare_at_price_minor = v_compare,
      cost_price_minor = v_cost, track_inventory = v_track, stock = v_stock, out_of_stock = v_out,
      size_chart = coalesce(p_payload->>'sizeChart', ''), attributes = coalesce(p_payload->>'attributes', ''),
      seo_title = coalesce(p_payload->>'seoTitle', ''), seo_description = coalesce(p_payload->>'seoDescription', ''),
      publication_status = v_publication
      where id = v_product.id returning * into v_product;
  end if;
  delete from public.product_options where product_id = v_product.id;
  for v_item in select value from jsonb_array_elements(coalesce(p_payload->'options', '[]'::jsonb)) loop
    insert into public.product_options (product_id, name, values, position)
    values (v_product.id, coalesce(v_item->>'name', ''), coalesce(v_item->'values', '[]'::jsonb), coalesce((v_item->>'position')::integer, 0));
  end loop;
  if jsonb_array_length(coalesce(p_payload->'variants', '[]'::jsonb)) > 0 then
    update public.product_variants set archived = true where product_id = v_product.id;
    for v_item in select value from jsonb_array_elements(p_payload->'variants') loop
      v_id_text := coalesce(v_item->>'id', '');
      v_id := case when v_id_text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then v_id_text::uuid else null end;
      if v_id is not null and exists (select 1 from public.product_variants where id = v_id and product_id = v_product.id) then
        update public.product_variants set label = coalesce(v_item->>'label', 'Variant'), options = coalesce(v_item->'combination', '{}'::jsonb),
          sku = coalesce(v_item->>'sku', ''), price_minor = coalesce((v_item->>'priceMinor')::bigint, v_price),
          stock = coalesce((v_item->>'stock')::integer, v_stock), archived = coalesce((v_item->>'archived')::boolean, false)
          where id = v_id;
      else
        insert into public.product_variants (product_id, label, options, sku, price_minor, stock, archived)
        values (v_product.id, coalesce(v_item->>'label', 'Variant'), coalesce(v_item->'combination', '{}'::jsonb),
          coalesce(v_item->>'sku', ''), coalesce((v_item->>'priceMinor')::bigint, v_price), coalesce((v_item->>'stock')::integer, v_stock),
          coalesce((v_item->>'archived')::boolean, false));
      end if;
    end loop;
  elsif not exists (select 1 from public.product_variants where product_id = v_product.id) then
    insert into public.product_variants (product_id, label, options, sku, price_minor, stock)
      values (v_product.id, 'Standard', '{}'::jsonb, v_product.sku, v_price, v_stock);
  end if;
  delete from public.product_images where product_id = v_product.id;
  for v_item in select value from jsonb_array_elements(coalesce(p_payload->'images', '[]'::jsonb)) loop
    insert into public.product_images (product_id, media_id, position)
    values (v_product.id, (v_item->>'id')::uuid, coalesce((v_item->>'position')::integer, 0));
  end loop;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, v_action, p_idempotency_key, p_request_hash, jsonb_build_object('productId', v_product.id));
  end if;
  return jsonb_build_object('ok', true, 'productId', v_product.id, 'replayed', false);
end;
$$;

create or replace function public.beevo_save_seller_category(
  p_seller_id uuid, p_category_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_category public.store_collections%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_action text := 'category:' || coalesce(p_category_id::text, 'new');
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_slug text := btrim(coalesce(p_payload->>'slug', ''));
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or char_length(v_name) not between 1 and 120 or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid category details.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-category:' || p_seller_id::text || ':' || coalesce(p_category_id::text, 'new'), 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = v_action and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'categoryId', v_receipt.response->>'categoryId', 'replayed', true);
    end if;
  end if;
  select * into v_store from public.stores where seller_id = p_seller_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.'); end if;
  if p_category_id is not null then
    select * into v_category from public.store_collections where id = p_category_id and store_id = v_store.id for update;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Category not found.'); end if;
  end if;
  if v_slug = '' then
    v_slug := trim(both '-' from lower(regexp_replace(v_name, '[^a-zA-Z0-9]+', '-', 'g')));
    if char_length(v_slug) < 3 then v_slug := 'category'; end if;
    v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  end if;
  if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or exists (select 1 from public.store_collections where store_id = v_store.id and slug = v_slug and id is distinct from p_category_id) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This category slug is unavailable.');
  end if;
  if p_category_id is null then
    insert into public.store_collections (store_id, slug, name, description, position, archived)
    values (v_store.id, v_slug, v_name, coalesce(p_payload->>'description', ''), coalesce((p_payload->>'position')::integer, 0), coalesce((p_payload->>'archived')::boolean, false))
    returning * into v_category;
  else
    update public.store_collections set slug = v_slug, name = v_name, description = coalesce(p_payload->>'description', ''),
      position = coalesce((p_payload->>'position')::integer, position), archived = coalesce((p_payload->>'archived')::boolean, archived)
      where id = v_category.id returning * into v_category;
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, v_action, p_idempotency_key, p_request_hash, jsonb_build_object('categoryId', v_category.id));
  end if;
  return jsonb_build_object('ok', true, 'categoryId', v_category.id, 'replayed', false);
end;
$$;

create or replace function public.beevo_reorder_seller_category(
  p_seller_id uuid, p_category_id uuid, p_direction text, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_category public.store_collections%rowtype;
  v_other public.store_collections%rowtype;
  v_position integer;
  v_receipt public.seller_action_receipts%rowtype;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_direction not in ('up', 'down') or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid reorder request.');
  end if;
  select * into v_store from public.stores where seller_id = p_seller_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.'); end if;
  select * into v_category from public.store_collections where id = p_category_id and store_id = v_store.id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Category not found.'); end if;
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = 'category_reorder:' || p_category_id::text and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'categoryId', p_category_id, 'replayed', true);
    end if;
  end if;
  v_position := case when p_direction = 'up' then v_category.position - 1 else v_category.position + 1 end;
  select * into v_other from public.store_collections where store_id = v_store.id and position = v_position and id <> p_category_id for update;
  if found then
    update public.store_collections set position = v_category.position where id = v_category.id;
    update public.store_collections set position = v_position where id = v_other.id;
  else
    update public.store_collections set position = greatest(0, v_position) where id = v_category.id;
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, 'category_reorder:' || p_category_id::text, p_idempotency_key, p_request_hash, jsonb_build_object('categoryId', p_category_id));
  end if;
  return jsonb_build_object('ok', true, 'categoryId', p_category_id, 'replayed', false);
end;
$$;

create or replace function public.beevo_save_seller_discount(
  p_seller_id uuid, p_discount_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_discount public.seller_discounts%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_action text := 'discount:' || coalesce(p_discount_id::text, 'new');
  v_code text := upper(btrim(coalesce(p_payload->>'code', '')));
  v_scope text := coalesce(p_payload->>'scope', '');
  v_type text := coalesce(p_payload->>'discountType', '');
  v_value numeric := coalesce((p_payload->>'discountValue')::numeric, 0);
  v_start timestamptz;
  v_end timestamptz;
  v_limit integer := coalesce((p_payload->>'usageLimit')::integer, 0);
  v_item jsonb;
  v_target uuid;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or v_code !~ '^[A-Z0-9][A-Z0-9_-]{2,39}$'
    or v_scope not in ('products', 'categories') or v_type not in ('percent', 'fixed') or v_value <= 0
    or (v_type = 'percent' and v_value > 100) or v_limit < 1 or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid discount rule.');
  end if;
  begin v_start := (p_payload->>'startsAt')::timestamptz; v_end := (p_payload->>'endsAt')::timestamptz; exception when others then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid discount schedule.');
  end;
  if v_end <= v_start or jsonb_typeof(coalesce(p_payload->'targetIds', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_payload->'targetIds', '[]'::jsonb)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A schedule and at least one target are required.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-discount:' || p_seller_id::text || ':' || coalesce(p_discount_id::text, 'new'), 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = v_action and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'discountId', v_receipt.response->>'discountId', 'replayed', true);
    end if;
  end if;
  select * into v_store from public.stores where seller_id = p_seller_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.'); end if;
  if p_discount_id is not null then
    select * into v_discount from public.seller_discounts where id = p_discount_id and store_id = v_store.id for update;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Discount not found.'); end if;
  end if;
  if exists (select 1 from public.seller_discounts where store_id = v_store.id and code = v_code and id is distinct from p_discount_id) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'This discount code is already used.');
  end if;
  for v_item in select value from jsonb_array_elements(p_payload->'targetIds') loop
    v_target := null;
    begin v_target := (v_item->>'id')::uuid; exception when others then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid discount target.');
    end;
    if v_scope = 'products' and not exists (select 1 from public.products where id = v_target and store_id = v_store.id) then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A discount target is not owned by this seller.');
    end if;
    if v_scope = 'categories' and not exists (select 1 from public.store_collections where id = v_target and store_id = v_store.id) then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'A discount target is not owned by this seller.');
    end if;
  end loop;
  if p_discount_id is null then
    insert into public.seller_discounts (store_id, code, name, rule_description, scope, discount_type, discount_value, starts_at, ends_at, usage_limit, active)
    values (v_store.id, v_code, coalesce(p_payload->>'name', v_code), coalesce(p_payload->>'ruleDescription', ''), v_scope, v_type, v_value, v_start, v_end, v_limit, coalesce((p_payload->>'active')::boolean, true))
    returning * into v_discount;
  else
    update public.seller_discounts set code = v_code, name = coalesce(p_payload->>'name', name), rule_description = coalesce(p_payload->>'ruleDescription', rule_description),
      scope = v_scope, discount_type = v_type, discount_value = v_value, starts_at = v_start, ends_at = v_end,
      usage_limit = v_limit, active = coalesce((p_payload->>'active')::boolean, active)
      where id = v_discount.id returning * into v_discount;
  end if;
  delete from public.seller_discount_targets where discount_id = v_discount.id;
  for v_item in select value from jsonb_array_elements(p_payload->'targetIds') loop
    insert into public.seller_discount_targets (discount_id, target_type, target_id)
      values (v_discount.id, case when v_scope = 'products' then 'product' else 'category' end, (v_item->>'id')::uuid);
  end loop;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, v_action, p_idempotency_key, p_request_hash, jsonb_build_object('discountId', v_discount.id));
  end if;
  return jsonb_build_object('ok', true, 'discountId', v_discount.id, 'replayed', false);
end;
$$;

create or replace function public.beevo_save_seller_store(
  p_seller_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_slug text := btrim(coalesce(p_payload->>'slug', ''));
  v_name text := btrim(coalesce(p_payload->>'displayName', ''));
  v_phone text := regexp_replace(coalesce(p_payload->>'whatsappNumber', ''), '[\s()+-]', '', 'g');
  v_logo_id uuid;
  v_logo_text text := coalesce(p_payload->>'logoMediaId', '');
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or char_length(v_name) not between 1 and 120
    or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_slug) not between 3 and 48
    or v_slug in ('clothing-preview', 'jewellery-preview', 'home-preview', 'beauty-preview') or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid store details.');
  end if;
  if v_phone ~ '^91[6-9][0-9]{9}$' then v_phone := substr(v_phone, 3); end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid WhatsApp number.'); end if;
  if coalesce(p_payload->>'businessEmail', '') <> '' and coalesce(p_payload->>'businessEmail', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Enter a valid business email.');
  end if;
  if v_logo_text <> '' then
    if v_logo_text !~ '^[0-9a-f-]{36}$' then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid logo media.'); end if;
    v_logo_id := v_logo_text::uuid;
    if not exists (select 1 from public.media_assets where id = v_logo_id and seller_id = p_seller_id and upload_status = 'uploaded') then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Logo media is not owned by this seller.');
    end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-store:' || p_seller_id::text, 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = 'store' and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'storeId', v_receipt.response->>'storeId', 'replayed', true);
    end if;
  end if;
  select * into v_store from public.stores where seller_id = p_seller_id for update;
  if exists (select 1 from public.stores where slug = v_slug and seller_id <> p_seller_id) then
    return jsonb_build_object('ok', false, 'error', 'slug_taken', 'message', 'This store slug is already taken.');
  end if;
  if v_store.id is null then
    insert into public.stores (seller_id, slug, display_name, description, tagline, category, logo_media_id, whatsapp_number,
      business_email, business_phone, announcement, returns_policy, terms_policy, shipping_policy, dispatch_info, delivery_info,
      shipping_charges, publication_status, brand_primary_color, brand_accent_color)
    values (p_seller_id, v_slug, v_name, coalesce(p_payload->>'description', ''), coalesce(p_payload->>'tagline', ''),
      coalesce(p_payload->>'category', 'other-physical'), v_logo_id, v_phone, lower(coalesce(p_payload->>'businessEmail', '')),
      coalesce(p_payload->>'businessPhone', ''), coalesce(p_payload->>'announcement', ''), coalesce(p_payload->>'returnsPolicy', ''),
      coalesce(p_payload->>'termsPolicy', ''), coalesce(p_payload->>'shippingPolicy', ''), coalesce(p_payload->>'dispatchInfo', ''),
      coalesce(p_payload->>'deliveryInfo', ''), coalesce(p_payload->>'shippingCharges', ''), coalesce(p_payload->>'publicationStatus', 'draft'),
      coalesce(p_payload->>'primaryColor', '#052e21'), coalesce(p_payload->>'accentColor', '#b8f135')) returning * into v_store;
  else
    update public.stores set slug = v_slug, display_name = v_name, description = coalesce(p_payload->>'description', description),
      tagline = coalesce(p_payload->>'tagline', tagline), category = coalesce(p_payload->>'category', category), logo_media_id = coalesce(v_logo_id, logo_media_id),
      whatsapp_number = v_phone, business_email = lower(coalesce(p_payload->>'businessEmail', business_email)),
      business_phone = coalesce(p_payload->>'businessPhone', business_phone), announcement = coalesce(p_payload->>'announcement', announcement),
      returns_policy = coalesce(p_payload->>'returnsPolicy', returns_policy), terms_policy = coalesce(p_payload->>'termsPolicy', terms_policy),
      shipping_policy = coalesce(p_payload->>'shippingPolicy', shipping_policy), dispatch_info = coalesce(p_payload->>'dispatchInfo', dispatch_info),
      delivery_info = coalesce(p_payload->>'deliveryInfo', delivery_info), shipping_charges = coalesce(p_payload->>'shippingCharges', shipping_charges),
      publication_status = coalesce(p_payload->>'publicationStatus', publication_status),
      brand_primary_color = coalesce(p_payload->>'primaryColor', brand_primary_color), brand_accent_color = coalesce(p_payload->>'accentColor', brand_accent_color)
      where id = v_store.id returning * into v_store;
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, 'store', p_idempotency_key, p_request_hash, jsonb_build_object('storeId', v_store.id));
  end if;
  return jsonb_build_object('ok', true, 'storeId', v_store.id, 'replayed', false);
end;
$$;

create or replace function public.beevo_save_seller_account(
  p_seller_id uuid, p_payload jsonb, p_idempotency_key text, p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_seller public.sellers%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_avatar uuid;
  v_avatar_text text := coalesce(p_payload->>'avatarMediaId', '');
  v_preferences jsonb;
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid account details.');
  end if;
  if v_avatar_text <> '' then
    if v_avatar_text !~ '^[0-9a-f-]{36}$' then return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid avatar media.'); end if;
    v_avatar := v_avatar_text::uuid;
    if not exists (select 1 from public.media_assets where id = v_avatar and seller_id = p_seller_id and upload_status = 'uploaded') then
      return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Avatar media is not owned by this seller.');
    end if;
  end if;
  v_preferences := coalesce(p_payload->'notificationPreferences', '{}'::jsonb);
  if jsonb_typeof(v_preferences) <> 'object' or (v_preferences->>'sound')::boolean is true and (v_preferences->>'newOrder')::boolean is not true then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Sound requires new-order notifications.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-account:' || p_seller_id::text, 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = 'account' and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'sellerId', v_receipt.response->>'sellerId', 'replayed', true);
    end if;
  end if;
  select * into v_seller from public.sellers where id = p_seller_id for update;
  update public.sellers set name = coalesce(p_payload->>'name', name), avatar_media_id = coalesce(v_avatar, avatar_media_id),
    notification_preferences = case when p_payload ? 'notificationPreferences' then v_preferences else notification_preferences end
    where id = p_seller_id returning * into v_seller;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, 'account', p_idempotency_key, p_request_hash, jsonb_build_object('sellerId', p_seller_id));
  end if;
  return jsonb_build_object('ok', true, 'sellerId', p_seller_id, 'replayed', false);
end;
$$;

create or replace function public.beevo_attach_seller_media(
  p_seller_id uuid,
  p_kind text,
  p_target_id uuid,
  p_payload jsonb,
  p_idempotency_key text,
  p_request_hash text
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store public.stores%rowtype;
  v_product public.products%rowtype;
  v_media public.media_assets%rowtype;
  v_receipt public.seller_action_receipts%rowtype;
  v_action text := 'media:' || p_kind || ':' || coalesce(p_target_id::text, 'account');
begin
  perform public.beevo_require_verified_seller(p_seller_id);
  if p_kind not in ('product', 'store_logo', 'avatar') or p_payload is null or jsonb_typeof(p_payload) <> 'object'
    or coalesce(p_payload->>'storageKey', '') !~ '^sellers/[0-9a-f-]+/[a-z-]+/[0-9a-f-]+\.(jpg|png|webp|avif)$'
    or coalesce(p_payload->>'mimeType', '') not in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')
    or (p_payload->>'sizeBytes')::integer <= 0 or (p_payload->>'sizeBytes')::integer > 5242880
    or (p_payload->>'width')::integer <= 0 or (p_payload->>'height')::integer <= 0 or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'Invalid media metadata.');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('seller-media:' || p_seller_id::text || ':' || coalesce(p_target_id::text, 'account'), 0));
  if p_idempotency_key is not null then
    select * into v_receipt from public.seller_action_receipts where seller_id = p_seller_id and action = v_action and action_key = p_idempotency_key;
    if found then
      if v_receipt.request_hash <> p_request_hash then return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.'); end if;
      return jsonb_build_object('ok', true, 'mediaId', v_receipt.response->>'mediaId', 'replayed', true);
    end if;
  end if;
  if p_kind = 'product' then
    select p.* into v_product from public.products p join public.stores s on s.id = p.store_id
      where p.id = p_target_id and s.seller_id = p_seller_id for update of p;
    if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Product not found.'); end if;
  elsif p_kind = 'store_logo' then
    select * into v_store from public.stores where seller_id = p_seller_id for update;
    if not found or (p_target_id is not null and v_store.id <> p_target_id) then
      return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Store not found.');
    end if;
  end if;
  insert into public.media_assets (seller_id, storage_key, bucket, mime_type, size_bytes, width, height, alt)
  values (p_seller_id, p_payload->>'storageKey', coalesce(p_payload->>'bucket', 'beevo-private'),
    p_payload->>'mimeType', (p_payload->>'sizeBytes')::integer, (p_payload->>'width')::integer, (p_payload->>'height')::integer,
    coalesce(p_payload->>'alt', '')) returning * into v_media;
  if p_kind = 'product' then
    insert into public.product_images (product_id, media_id, position) values (p_target_id, v_media.id, coalesce((p_payload->>'position')::integer, 0));
  elsif p_kind = 'store_logo' then
    update public.stores set logo_media_id = v_media.id where id = v_store.id;
  else
    update public.sellers set avatar_media_id = v_media.id where id = p_seller_id;
  end if;
  if p_idempotency_key is not null then
    insert into public.seller_action_receipts (seller_id, action, action_key, request_hash, response)
      values (p_seller_id, v_action, p_idempotency_key, p_request_hash, jsonb_build_object('mediaId', v_media.id));
  end if;
  return jsonb_build_object('ok', true, 'mediaId', v_media.id, 'replayed', false);
end;
$$;

-- Only authenticated sellers and the service-role worker may execute these
-- definer functions. No anon grant is intentionally added.
revoke all on function public.beevo_seller_order_status(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.beevo_seller_order_status(uuid, uuid, text, text, text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_product(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_save_seller_product(uuid, uuid, jsonb, text, text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_category(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_save_seller_category(uuid, uuid, jsonb, text, text) to authenticated, service_role;
revoke all on function public.beevo_reorder_seller_category(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.beevo_reorder_seller_category(uuid, uuid, text, text, text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_discount(uuid, uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_save_seller_discount(uuid, uuid, jsonb, text, text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_store(uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_save_seller_store(uuid, jsonb, text, text) to authenticated, service_role;
revoke all on function public.beevo_save_seller_account(uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_save_seller_account(uuid, jsonb, text, text) to authenticated, service_role;
revoke all on function public.beevo_attach_seller_media(uuid, text, uuid, jsonb, text, text) from public, anon;
grant execute on function public.beevo_attach_seller_media(uuid, text, uuid, jsonb, text, text) to authenticated, service_role;
