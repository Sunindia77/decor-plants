alter table public.customer_orders
  drop constraint if exists customer_orders_status_check;

alter table public.customer_orders
  add constraint customer_orders_status_check
  check (status in (
    'pending', 'awaiting_confirmation', 'confirmed', 'processing',
    'picking_products', 'packing', 'ready_for_dispatch', 'shipped',
    'out_for_delivery', 'delivered', 'on_hold', 'awaiting_customer_info',
    'rejected', 'cancelled'
  ));

alter table public.customer_orders
  add column if not exists courier_partner text,
  add column if not exists shipping_provider text,
  add column if not exists shipping_tracking_number text,
  add column if not exists shipping_tracking_url text,
  add column if not exists shipping_date timestamptz,
  add column if not exists estimated_delivery_date date,
  add column if not exists dispatch_remarks text,
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmed_by uuid,
  add column if not exists rejected_at timestamptz,
  add column if not exists rejected_by uuid,
  add column if not exists rejection_reason text,
  add column if not exists hold_reason text,
  add column if not exists hold_requested_at timestamptz,
  add column if not exists customer_info_request text,
  add column if not exists customer_info_response text,
  add column if not exists customer_info_resolved_at timestamptz,
  add column if not exists cancellation_reason text,
  add column if not exists cancelled_by uuid,
  add column if not exists refund_status text
    check (refund_status in ('not_applicable', 'pending', 'processing', 'completed', 'failed'));

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('super_admin', 'order_manager', 'payment_manager', 'inventory_manager', 'support_executive')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_permissions (
  role text not null,
  permission text not null,
  primary key (role, permission)
);

insert into public.admin_permissions (role, permission) values
  ('super_admin', 'orders.view'), ('super_admin', 'orders.confirm'), ('super_admin', 'orders.reject'),
  ('super_admin', 'orders.update'), ('super_admin', 'orders.shipping'), ('super_admin', 'payments.view'),
  ('super_admin', 'payments.verify'), ('super_admin', 'payments.refund'), ('super_admin', 'inventory.view'),
  ('super_admin', 'inventory.update'), ('super_admin', 'customers.view'), ('super_admin', 'reports.view'),
  ('super_admin', 'admins.manage'), ('super_admin', 'settings.manage'), ('super_admin', 'notes.manage'),
  ('order_manager', 'orders.view'), ('order_manager', 'orders.confirm'), ('order_manager', 'orders.reject'),
  ('order_manager', 'orders.update'), ('order_manager', 'orders.shipping'), ('order_manager', 'customers.view'),
  ('order_manager', 'notes.manage'), ('payment_manager', 'orders.view'), ('payment_manager', 'payments.view'),
  ('payment_manager', 'payments.verify'), ('payment_manager', 'payments.refund'),
  ('inventory_manager', 'orders.view'), ('inventory_manager', 'inventory.view'),
  ('inventory_manager', 'inventory.update'), ('support_executive', 'orders.view'),
  ('support_executive', 'customers.view'), ('support_executive', 'notes.manage')
on conflict do nothing;

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  previous_status text,
  new_status text not null,
  changed_by uuid,
  changed_by_type text not null check (changed_by_type in ('customer', 'admin', 'system', 'payment_gateway')),
  remarks text,
  customer_description text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_admin_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  admin_user_id uuid not null references public.admin_users(id) on delete restrict,
  note text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references public.admin_users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_state jsonb,
  after_state jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  event_type text not null,
  channel text not null check (channel in ('email', 'whatsapp', 'sms')),
  recipient text,
  status text not null check (status in ('pending', 'sent', 'failed')),
  provider_reference text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_items (
  product_id text primary key,
  product_name text not null,
  available_quantity integer not null default 0 check (available_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete cascade,
  product_id text not null references public.inventory_items(product_id),
  quantity integer not null check (quantity > 0),
  status text not null check (status in ('reserved', 'deducted', 'released')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.customer_orders(id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  status text not null check (status in ('requested', 'initiated', 'processing', 'completed', 'failed', 'cancelled')),
  razorpay_refund_id text,
  requested_by uuid,
  approved_by uuid,
  reason text,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.customer_orders(id) on delete cascade,
  courier_partner text,
  shipping_provider text,
  tracking_number text,
  tracking_url text,
  shipped_at timestamptz,
  estimated_delivery_date date,
  dispatch_remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_orders_status_created_idx
  on public.customer_orders(status, created_at desc);
create index if not exists customer_orders_payment_status_idx
  on public.customer_orders(payment_status, created_at desc);
create index if not exists order_status_history_order_created_idx
  on public.order_status_history(order_id, created_at desc);
alter table public.admin_users enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.order_status_history enable row level security;
alter table public.order_admin_notes enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.order_notifications enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.refunds enable row level security;
alter table public.shipments enable row level security;

create index if not exists admin_audit_logs_created_idx
  on public.admin_audit_logs(created_at desc);

create or replace function public.admin_get_context(p_user_id uuid)
returns table (admin_id uuid, role text, permissions text[])
language sql
security definer
set search_path = ''
as $$
  select au.id, au.role,
    coalesce(array_agg(ap.permission) filter (where ap.permission is not null), array[]::text[])
  from public.admin_users au
  left join public.admin_permissions ap on ap.role = au.role
  where au.user_id = p_user_id and au.active = true
  group by au.id, au.role;
$$;

revoke all on function public.admin_get_context(uuid) from public, anon, authenticated;
grant execute on function public.admin_get_context(uuid) to service_role;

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

  if p_new_status = 'confirmed' then
    is_allowed := previous_status in ('awaiting_confirmation', 'on_hold')
      and current_order.payment_status = 'paid';
  elsif p_new_status = 'processing' then
    is_allowed := previous_status = 'confirmed';
  elsif p_new_status = 'picking_products' then
    is_allowed := previous_status = 'processing';
  elsif p_new_status = 'packing' then
    is_allowed := previous_status = 'picking_products';
  elsif p_new_status = 'ready_for_dispatch' then
    is_allowed := previous_status = 'packing';
  elsif p_new_status = 'shipped' then
    is_allowed := previous_status = 'ready_for_dispatch';
  elsif p_new_status = 'out_for_delivery' then
    is_allowed := previous_status = 'shipped';
  elsif p_new_status = 'delivered' then
    is_allowed := previous_status = 'out_for_delivery';
  elsif p_new_status = 'on_hold' then
    is_allowed := previous_status in ('awaiting_confirmation', 'confirmed', 'processing', 'picking_products', 'packing');
  elsif p_new_status = 'awaiting_confirmation' and previous_status = 'on_hold' then
    is_allowed := current_order.payment_status = 'paid';
  elsif p_new_status = 'awaiting_customer_info' then
    is_allowed := previous_status in ('awaiting_confirmation', 'confirmed', 'on_hold');
  elsif p_new_status = 'rejected' or p_new_status = 'cancelled' then
    is_allowed := previous_status not in ('shipped', 'out_for_delivery', 'delivered', 'cancelled', 'rejected');
  else
    is_allowed := false;
  end if;

  if not is_allowed then
    raise exception 'Invalid order status transition' using errcode = 'P0001';
  end if;

  if p_new_status = 'confirmed' then
    if exists (
      select 1
      from public.customer_order_items oi
      left join public.inventory_items ii on ii.product_id = oi.product_id
      where oi.order_id = p_order_id
        and coalesce(ii.available_quantity - ii.reserved_quantity, -1) < oi.quantity
    ) then
      raise exception 'Insufficient inventory for order' using errcode = 'P0001';
    end if;

    insert into public.inventory_reservations(order_id, product_id, quantity, status)
    select p_order_id, oi.product_id, oi.quantity, 'reserved'
    from public.customer_order_items oi
    on conflict (order_id, product_id) do nothing;

    update public.inventory_items ii
    set reserved_quantity = reserved_quantity + oi.quantity,
        updated_at = now()
    from public.customer_order_items oi
    where oi.order_id = p_order_id and ii.product_id = oi.product_id;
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

  insert into public.order_status_history(
    order_id, previous_status, new_status, changed_by, changed_by_type, remarks,
    customer_description
  ) values (
    p_order_id, previous_status, p_new_status, p_admin_user_id, 'admin', p_remarks,
    case p_new_status
      when 'awaiting_confirmation' then 'Your order is awaiting confirmation.'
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

  return current_order;
end;
$$;

revoke all on function public.admin_update_order_status(uuid, uuid, text, text, text, text, text, text, date) from public, anon, authenticated;
grant execute on function public.admin_update_order_status(uuid, uuid, text, text, text, text, text, text, date) to service_role;

create or replace function public.complete_razorpay_payment(
  p_order_id uuid,
  p_user_id uuid,
  p_razorpay_order_id text,
  p_razorpay_payment_id text
)
returns table (id uuid, order_number text, payment_status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.customer_orders%rowtype;
begin
  select * into current_order
  from public.customer_orders
  where customer_orders.id = p_order_id
  for update;

  if not found
    or (p_user_id is not null and current_order.user_id <> p_user_id)
    or current_order.razorpay_order_id is distinct from p_razorpay_order_id
  then
    raise exception 'Payment does not match this order' using errcode = '42501';
  end if;

  if current_order.payment_status = 'paid' then
    if current_order.razorpay_payment_id is distinct from p_razorpay_payment_id then
      raise exception 'Order has already been paid with a different payment' using errcode = '23505';
    end if;
    return query select current_order.id, current_order.order_number, current_order.payment_status;
    return;
  end if;

  update public.customer_orders
  set payment_status = 'paid',
      razorpay_payment_id = p_razorpay_payment_id,
      payment_paid_at = coalesce(payment_paid_at, now()),
      status = 'awaiting_confirmation'
  where customer_orders.id = p_order_id;

  insert into public.order_status_history(
    order_id, previous_status, new_status, changed_by, changed_by_type,
    remarks, customer_description
  ) values (
    p_order_id, 'pending', 'awaiting_confirmation', null, 'payment_gateway',
    'Razorpay payment captured and verified', 'Payment confirmed. Your order is awaiting admin confirmation.'
  );

  return query select p_order_id, current_order.order_number, 'paid'::text;
end;
$$;

revoke all on function public.complete_razorpay_payment(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_razorpay_payment(uuid, uuid, text, text) to service_role;
