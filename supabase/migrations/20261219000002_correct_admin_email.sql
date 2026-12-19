insert into public.admin_users (user_id, email, role, active)
select id, 'surajsatav1994@gmail.com', 'super_admin', true
from auth.users
where lower(coalesce(email, '')) = 'surajsatav1994@gmail.com'
on conflict (user_id) do update
set email = 'surajsatav1994@gmail.com',
    role = 'super_admin',
    active = true,
    updated_at = now();

update public.admin_users
set active = false,
    updated_at = now()
where lower(email) = 'surajsatav1994@gmial.com';

drop policy if exists "Customers and admin can read orders" on public.customer_orders;
create policy "Customers and admin can read orders"
  on public.customer_orders
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'surajsatav1994@gmail.com'
  );

drop policy if exists "Customers and admin can read order items" on public.customer_order_items;
create policy "Customers and admin can read order items"
  on public.customer_order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.customer_orders
      where customer_orders.id = customer_order_items.order_id
        and (
          customer_orders.user_id = (select auth.uid())
          or lower(coalesce((select auth.jwt() ->> 'email'), '')) = 'surajsatav1994@gmail.com'
        )
    )
  );
