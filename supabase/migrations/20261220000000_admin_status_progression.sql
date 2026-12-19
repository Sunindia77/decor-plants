create or replace function public.admin_update_order_status(
  p_order_id uuid,
  p_admin_user_id uuid,
  p_new_status text,
  p_remarks text default null,
  p_tracking_number text default null,
  p_tracking_url text default null,
  p_courier_partner text default null,
  p_shipping_provider text default null,
  p_estimated_delivery_date date default null
)
returns public.customer_orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.customer_orders%rowtype;
  previous_status text;
  previous_rank integer;
  next_rank integer;
  is_allowed boolean := false;
begin
  if not exists (
    select 1 from public.admin_users
    where id = p_admin_user_id and active = true
      and role in ('super_admin', 'order_manager')
  ) then
    raise exception 'Admin permission denied' using errcode = '42501';
  end if;

  select * into current_order
  from public.customer_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  previous_status := current_order.status;

  previous_rank := case previous_status
    when 'pending' then 0
    when 'awaiting_confirmation' then 1
    when 'on_hold' then 1
    when 'awaiting_customer_info' then 1
    when 'confirmed' then 2
    when 'processing' then 3
    when 'picking_products' then 4
    when 'packing' then 5
    when 'ready_for_dispatch' then 6
    when 'shipped' then 7
    when 'out_for_delivery' then 8
    when 'delivered' then 9
    else -1
  end;

  next_rank := case p_new_status
    when 'confirmed' then 2
    when 'processing' then 3
    when 'picking_products' then 4
    when 'packing' then 5
    when 'ready_for_dispatch' then 6
    when 'shipped' then 7
    when 'out_for_delivery' then 8
    when 'delivered' then 9
    else -1
  end;

  if p_new_status = previous_status then
    is_allowed := true;
  elsif p_new_status = 'confirmed' then
    is_allowed := previous_status in ('pending', 'awaiting_confirmation', 'on_hold', 'awaiting_customer_info')
      and current_order.payment_status = 'paid';
  elsif p_new_status in ('processing', 'picking_products', 'packing', 'ready_for_dispatch', 'shipped', 'out_for_delivery', 'delivered') then
    is_allowed := previous_rank >= 2
      and next_rank > previous_rank
      and current_order.payment_status = 'paid';
  elsif p_new_status = 'on_hold' then
    is_allowed := previous_status not in ('shipped', 'out_for_delivery', 'delivered', 'rejected', 'cancelled');
  elsif p_new_status = 'awaiting_confirmation' then
    is_allowed := previous_status = 'on_hold' and current_order.payment_status = 'paid';
  elsif p_new_status = 'awaiting_customer_info' then
    is_allowed := previous_status not in ('shipped', 'out_for_delivery', 'delivered', 'rejected', 'cancelled');
  elsif p_new_status = 'rejected' or p_new_status = 'cancelled' then
    is_allowed := previous_status not in ('shipped', 'out_for_delivery', 'delivered', 'rejected', 'cancelled');
  else
    is_allowed := false;
  end if;

  if not is_allowed then
    raise exception 'Invalid order status transition' using errcode = 'P0001';
  end if;

  if p_new_status = 'confirmed' and previous_status <> 'confirmed' then
    if exists (
      select 1
      from public.customer_order_items oi
      left join public.inventory_items ii on ii.product_id = oi.product_id
      where oi.order_id = p_order_id
        and coalesce(ii.available_quantity - ii.reserved_quantity, -1) < oi.quantity
    ) then
      raise exception 'Insufficient inventory for order' using errcode = 'P0001';
    end if;

    if not exists (
      select 1 from public.inventory_reservations
      where order_id = p_order_id and status = 'reserved'
    ) then
      insert into public.inventory_reservations(order_id, product_id, quantity, status)
      select p_order_id, oi.product_id, oi.quantity, 'reserved'
      from public.customer_order_items oi
      on conflict (order_id, product_id) do nothing;

      update public.inventory_items ii
      set reserved_quantity = reserved_quantity + oi.quantity,
          updated_at = now()
      from public.customer_order_items oi
      where oi.order_id = p_order_id
        and ii.product_id = oi.product_id
        and exists (
          select 1 from public.inventory_reservations ir
          where ir.order_id = p_order_id
            and ir.product_id = oi.product_id
            and ir.status = 'reserved'
        );
    end if;
  end if;

  update public.customer_orders
  set status = p_new_status,
      confirmed_at = case when p_new_status = 'confirmed' then now() else confirmed_at end,
      confirmed_by = case when p_new_status = 'confirmed' then p_admin_user_id else confirmed_by end,
      rejected_at = case when p_new_status = 'rejected' then now() else rejected_at end,
      rejected_by = case when p_new_status = 'rejected' then p_admin_user_id else rejected_by end,
      rejection_reason = case when p_new_status = 'rejected' then p_remarks else rejection_reason end,
      hold_reason = case when p_new_status = 'on_hold' then p_remarks else hold_reason end,
      hold_requested_at = case when p_new_status = 'on_hold' then now() else hold_requested_at end,
      cancelled_by = case when p_new_status = 'cancelled' then p_admin_user_id else cancelled_by end,
      cancellation_reason = case when p_new_status = 'cancelled' then p_remarks else cancellation_reason end,
      tracking_number = coalesce(p_tracking_number, tracking_number),
      tracking_url = coalesce(p_tracking_url, tracking_url),
      shipping_tracking_number = coalesce(p_tracking_number, shipping_tracking_number),
      shipping_tracking_url = coalesce(p_tracking_url, shipping_tracking_url),
      courier_partner = coalesce(p_courier_partner, courier_partner),
      shipping_provider = coalesce(p_shipping_provider, shipping_provider),
      estimated_delivery_date = coalesce(p_estimated_delivery_date, estimated_delivery_date),
      dispatch_remarks = coalesce(p_remarks, dispatch_remarks),
      shipping_date = case when p_new_status = 'shipped' then now() else shipping_date end,
      updated_at = now()
  where id = p_order_id
  returning * into current_order;

  if p_new_status = 'shipped' then
    insert into public.shipments(order_id, courier_partner, shipping_provider, tracking_number, tracking_url, shipped_at, estimated_delivery_date, dispatch_remarks)
    values(p_order_id, p_courier_partner, p_shipping_provider, p_tracking_number, p_tracking_url, now(), p_estimated_delivery_date, p_remarks)
    on conflict (order_id) do update set
      courier_partner = excluded.courier_partner,
      shipping_provider = excluded.shipping_provider,
      tracking_number = excluded.tracking_number,
      tracking_url = excluded.tracking_url,
      shipped_at = excluded.shipped_at,
      estimated_delivery_date = excluded.estimated_delivery_date,
      dispatch_remarks = excluded.dispatch_remarks,
      updated_at = now();
  end if;

  if p_new_status <> previous_status then
    insert into public.order_status_history(
      order_id, previous_status, new_status, changed_by, changed_by_type, remarks, customer_description
    ) values (
      p_order_id, previous_status, p_new_status, p_admin_user_id, 'admin', p_remarks,
      case p_new_status
        when 'confirmed' then 'Your order has been confirmed.'
        when 'processing' then 'Your order is being processed.'
        when 'picking_products' then 'Your items are being picked.'
        when 'packing' then 'Your order is being packed.'
        when 'ready_for_dispatch' then 'Your order is ready for dispatch.'
        when 'shipped' then 'Your order has been shipped.'
        when 'out_for_delivery' then 'Your order is out for delivery.'
        when 'delivered' then 'Your order has been delivered.'
        when 'on_hold' then 'Your order is temporarily on hold.'
        when 'awaiting_customer_info' then 'Additional information is required for your order.'
        when 'rejected' then 'Your order could not be confirmed.'
        when 'cancelled' then 'Your order has been cancelled.'
        else 'Your order status has been updated.'
      end
    );

    insert into public.admin_audit_logs(admin_user_id, action, entity_type, entity_id, before_state, after_state)
    values (
      p_admin_user_id, 'order.status_changed', 'customer_order', p_order_id::text,
      jsonb_build_object('status', previous_status),
      jsonb_build_object('status', p_new_status, 'remarks', p_remarks)
    );
  end if;

  return current_order;
end;
$$;

revoke all on function public.admin_update_order_status(uuid, uuid, text, text, text, text, text, text, date) from public, anon, authenticated;
grant execute on function public.admin_update_order_status(uuid, uuid, text, text, text, text, text, text, date) to service_role;
