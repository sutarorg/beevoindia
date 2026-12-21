-- Provider-verified recovery for durable subscription intents. The server route
-- authenticates the exact admin and fetches Razorpay before calling this
-- function. Only service_role may execute it; provider assertions cannot be sent
-- directly by an authenticated browser or ordinary admin database session.
create or replace function public.beevo_admin_reconcile_subscription_order(
  p_admin_auth_user_id uuid,
  p_order_id uuid,
  p_provider_order_id text,
  p_provider_order_status text,
  p_provider_payment_id text,
  p_provider_payment_status text,
  p_expected_updated_at timestamptz,
  p_reason text,
  p_confirmation boolean,
  p_correlation_id text,
  p_idempotency_key text,
  p_request_hash text
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_admin public.admin_users%rowtype;
  v_admin_email text;
  v_order public.platform_subscription_orders%rowtype;
  v_receipt public.admin_action_receipts%rowtype;
  v_audit public.admin_audit_events%rowtype;
  v_before jsonb;
  v_after jsonb;
  v_reconciliation jsonb;
  v_response jsonb;
  v_expected bigint;
  v_next_status text;
begin
  if p_provider_order_id is null or p_provider_order_id !~ '^order_[A-Za-z0-9_-]+$'
    or p_provider_order_status is null or p_provider_order_status not in ('created', 'attempted', 'pending', 'paid', 'failed', 'expired', 'cancelled')
    or (p_provider_payment_id is not null and p_provider_payment_id !~ '^pay_[A-Za-z0-9_-]+$')
    or (p_provider_payment_id is null and p_provider_payment_status is not null)
    or (p_provider_payment_id is not null and p_provider_payment_status is null)
    or (p_provider_payment_id is not null and p_provider_payment_status not in ('captured', 'authorized', 'pending', 'created', 'failed'))
    or (p_provider_payment_status = 'captured' and p_provider_order_status <> 'paid')
    or char_length(coalesce(p_reason, '')) not between 10 and 1000 or p_confirmation is not true
    or p_expected_updated_at is null or p_correlation_id is null or p_correlation_id !~ '^[A-Za-z0-9._:-]{1,160}$'
    or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$'
    or p_request_hash is null or p_request_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_request', 'message', 'The admin reconciliation request is not valid.');
  end if;

  select * into v_admin from public.admin_users au
  where au.auth_user_id = p_admin_auth_user_id and au.enabled and au.role = 'super_admin';
  if not found then raise exception 'admin required' using errcode = '42501'; end if;
  select u.email into v_admin_email from auth.users u
  where u.id = v_admin.auth_user_id and lower(u.email) = lower(v_admin.email);
  if not found then raise exception 'admin required' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended('admin-subscription-order:' || p_admin_auth_user_id::text || ':' || p_order_id::text || ':' || p_idempotency_key, 0));
  select * into v_receipt from public.admin_action_receipts
  where actor_auth_user_id = p_admin_auth_user_id
    and action = 'subscription.order_reconcile:' || p_order_id::text and action_key = p_idempotency_key;
  if found then
    if v_receipt.request_hash is distinct from p_request_hash then
      return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Idempotency key reused with different details.');
    end if;
    return v_receipt.response;
  end if;

  select * into v_order from public.platform_subscription_orders where id = p_order_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found', 'message', 'Subscription order not found.'); end if;
  if v_order.updated_at <> p_expected_updated_at then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The subscription order changed; review the latest state.');
  end if;
  if v_order.status not in ('pending', 'reconciliation') then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'Only a pending or reconciliation order can be recovered.');
  end if;
  if v_order.provider_order_id is not null and v_order.provider_order_id <> p_provider_order_id then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The provider order does not match the durable intent.');
  end if;
  if v_order.provider_payment_id is not null and v_order.provider_payment_id is distinct from p_provider_payment_id then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The provider payment does not match the durable intent.');
  end if;
  if exists (select 1 from public.platform_subscription_orders where provider_order_id = p_provider_order_id and id <> p_order_id) then
    return jsonb_build_object('ok', false, 'error', 'conflict', 'message', 'The provider order belongs to a different durable intent.');
  end if;
  v_expected := case v_order.plan_id when 'month' then 29900 when 'quarter' then 79900 when 'year' then 249900 end;
  if v_order.amount_minor <> v_expected or v_order.currency <> 'INR' then
    return jsonb_build_object('ok', false, 'error', 'reconciliation_required', 'message', 'The durable order does not match its fixed INR plan.');
  end if;

  v_before := jsonb_build_object(
    'status', v_order.status, 'providerOrderId', v_order.provider_order_id,
    'providerPaymentId', v_order.provider_payment_id, 'updatedAt', v_order.updated_at
  );
  update public.platform_subscription_orders
  set provider_order_id = p_provider_order_id, status = 'reconciliation', updated_at = now()
  where id = p_order_id returning * into v_order;

  if p_provider_payment_id is null then
    v_next_status := case p_provider_order_status
      when 'failed' then 'failed' when 'cancelled' then 'failed' when 'expired' then 'expired'
      when 'paid' then 'reconciliation' else 'pending' end;
    update public.platform_subscription_orders set status = v_next_status, updated_at = now()
    where id = p_order_id returning * into v_order;
    v_reconciliation := jsonb_build_object(
      'ok', true, 'status', v_next_status, 'providerVerified', true,
      'paymentRequired', p_provider_order_status = 'paid'
    );
  else
    -- This nested call is reachable only from this service-role-only function.
    -- A false result rolls back the attachment, receipt writes, and audit.
    v_reconciliation := public.beevo_reconcile_subscription(
      v_order.seller_id, p_provider_order_id, p_provider_payment_id, v_expected, 'INR',
      p_provider_payment_status, true, null
    );
    if not coalesce((v_reconciliation->>'ok')::boolean, false) then
      raise exception 'provider payment reconciliation failed' using errcode = '22023';
    end if;
    select * into v_order from public.platform_subscription_orders where id = p_order_id;
  end if;

  v_after := jsonb_build_object(
    'status', v_order.status, 'providerOrderId', v_order.provider_order_id,
    'providerPaymentId', v_order.provider_payment_id, 'providerOrderStatus', p_provider_order_status,
    'providerPaymentStatus', p_provider_payment_status, 'paymentVerified', v_order.status = 'verified',
    'updatedAt', v_order.updated_at
  );
  insert into public.admin_audit_events
    (actor_auth_user_id, actor_email, action, target_type, target_id, target_label, reason, before_summary, after_summary, correlation_id)
  values
    (p_admin_auth_user_id, v_admin_email, 'subscription.order_reconcile', 'subscription_order', p_order_id::text,
     p_provider_order_id, p_reason, v_before, v_after, p_correlation_id)
  returning * into v_audit;

  v_response := jsonb_build_object('ok', true, 'order', to_jsonb(v_order), 'reconciliation', v_reconciliation, 'audit', to_jsonb(v_audit));
  insert into public.admin_action_receipts (actor_auth_user_id, action, action_key, request_hash, response)
  values (p_admin_auth_user_id, 'subscription.order_reconcile:' || p_order_id::text, p_idempotency_key, p_request_hash, v_response);
  return v_response;
end;
$$;

revoke all on function public.beevo_admin_reconcile_subscription_order(uuid, uuid, text, text, text, text, timestamptz, text, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.beevo_admin_reconcile_subscription_order(uuid, uuid, text, text, text, text, timestamptz, text, boolean, text, text, text) to service_role;
