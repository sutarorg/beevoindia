-- Restrictive policies are ANDed with *all* existing permissive policies,
-- including historical FOR ALL policies. Account and subscription records stay
-- available for renewal; commerce records require active seller entitlement.
create policy commerce_entitlement_read on public.store_collections as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.products as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.product_options as restrictive for select to authenticated
using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_active_store_owner(p.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.product_variants as restrictive for select to authenticated
using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_active_store_owner(p.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.product_images as restrictive for select to authenticated
using (exists (select 1 from public.products p where p.id = product_id and (public.beevo_is_active_store_owner(p.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.orders as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.order_items as restrictive for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_active_store_owner(o.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.order_events as restrictive for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_active_store_owner(o.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.seller_order_status_history as restrictive for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and (public.beevo_is_active_store_owner(o.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.seller_order_payments as restrictive for select to authenticated
using (public.beevo_is_active_seller_entitled(seller_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.seller_action_receipts as restrictive for select to authenticated
using (public.beevo_is_active_seller_entitled(seller_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.seller_discounts as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.seller_discount_targets as restrictive for select to authenticated
using (exists (select 1 from public.seller_discounts d where d.id = discount_id and (public.beevo_is_active_store_owner(d.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.seller_discount_usages as restrictive for select to authenticated
using (exists (select 1 from public.seller_discounts d where d.id = discount_id and (public.beevo_is_active_store_owner(d.store_id) or public.beevo_is_admin())));
create policy commerce_entitlement_read on public.inventory_reservations as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
create policy commerce_entitlement_read on public.inventory_ledger_entries as restrictive for select to authenticated
using (public.beevo_is_active_store_owner(store_id) or public.beevo_is_admin());
-- A verified seller retains the media asset currently used as their avatar.
create policy commerce_entitlement_read on public.media_assets as restrictive for select to authenticated
using (public.beevo_is_active_seller_entitled(seller_id) or public.beevo_is_admin() or exists (
  select 1 from public.sellers s where s.id = seller_id and s.auth_user_id = auth.uid() and s.avatar_media_id = media_assets.id
));
