insert into public.clients (profile_id, name, phone, email, active, created_by)
select
  p.id,
  p.full_name,
  p.phone,
  u.email,
  true,
  owner_profile.id
from public.profiles p
join auth.users u on u.id = p.id
cross join lateral (
  select id from public.profiles where role = 'owner' limit 1
) owner_profile
where p.role = 'client'
and not exists (
  select 1 from public.clients c where c.profile_id = p.id
);

insert into public.loyalty_cards (client_id, status, started_at)
select c.id, 'active', now()
from public.clients c
where not exists (
  select 1
  from public.loyalty_cards lc
  where lc.client_id = c.id
  and lc.status = 'active'
);
