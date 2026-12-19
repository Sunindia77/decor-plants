insert into public.admin_users (user_id, email, role, active)
select id, lower(coalesce(email, 'surajsatav1994@gmail.com')), 'super_admin', true
from auth.users
where lower(coalesce(email, '')) = 'surajsatav1994@gmail.com'
on conflict (user_id) do update
set email = excluded.email,
    role = 'super_admin',
    active = true,
    updated_at = now();
