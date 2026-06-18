-- Repair users created before the create-client-user Edge Function existed.
-- Run this once in the Supabase SQL editor if old client users cannot log in
-- because their email is not confirmed.
--
-- This confirms only users whose public profile role is "client".
-- It does not affect owner accounts.

update auth.users u
set
  email_confirmed_at = coalesce(u.email_confirmed_at, now()),
  confirmed_at = coalesce(u.confirmed_at, now()),
  updated_at = now()
from public.profiles p
where p.id = u.id
  and p.role = 'client'
  and u.email_confirmed_at is null;
