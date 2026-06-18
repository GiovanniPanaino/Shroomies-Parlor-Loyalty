create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null check (role in ('owner', 'client')),
  created_at timestamptz not null default now()
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  phone text,
  email text not null,
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.visit_tokens (
  id uuid primary key default gen_random_uuid(),
  token_code text not null unique,
  issued_by uuid not null references public.profiles(id),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by_client_id uuid references public.clients(id),
  created_at timestamptz not null default now()
);

create table if not exists public.stamps (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  card_id uuid not null references public.loyalty_cards(id) on delete cascade,
  token_id uuid not null references public.visit_tokens(id),
  stamp_number int not null check (stamp_number between 1 and 10),
  created_at timestamptz not null default now(),
  unique (token_id),
  unique (card_id, stamp_number)
);

create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  card_id uuid not null references public.loyalty_cards(id) on delete cascade,
  voucher_code text not null unique,
  status text not null default 'unused' check (status in ('unused', 'redeemed', 'expired')),
  issued_at timestamptz not null default now(),
  redeemed_at timestamptz
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_clients_profile_id on public.clients(profile_id);
create index if not exists idx_clients_created_by on public.clients(created_by);
create index if not exists idx_loyalty_cards_client_status on public.loyalty_cards(client_id, status);
create index if not exists idx_visit_tokens_token_code on public.visit_tokens(token_code);
create index if not exists idx_visit_tokens_unused on public.visit_tokens(used_at, expires_at);
create index if not exists idx_stamps_client_created_at on public.stamps(client_id, created_at);
create index if not exists idx_stamps_card_id on public.stamps(card_id);
create index if not exists idx_vouchers_client_status on public.vouchers(client_id, status);

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.visit_tokens enable row level security;
alter table public.stamps enable row level security;
alter table public.vouchers enable row level security;

create or replace function public.current_user_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.current_client_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from public.clients where profile_id = auth.uid() and active = true limit 1
$$;

create policy "profiles owner read all"
on public.profiles for select
to authenticated
using (public.current_user_role() = 'owner' or id = auth.uid());

create policy "profiles owner write all"
on public.profiles for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "clients owner all"
on public.clients for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "clients own read"
on public.clients for select
to authenticated
using (profile_id = auth.uid());

create policy "cards owner all"
on public.loyalty_cards for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "cards own read"
on public.loyalty_cards for select
to authenticated
using (client_id = public.current_client_id());

create policy "tokens owner all"
on public.visit_tokens for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "tokens client read claimable"
on public.visit_tokens for select
to authenticated
using (
  public.current_user_role() = 'client'
  and used_at is null
  and expires_at > now()
);

create policy "stamps owner all"
on public.stamps for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "stamps own read"
on public.stamps for select
to authenticated
using (client_id = public.current_client_id());

-- Clients cannot manually insert stamps with direct table writes. The proper
-- production solution is the claim_visit_token RPC or a Supabase Edge Function
-- that validates and writes the claim transaction with controlled privileges.

create policy "vouchers owner all"
on public.vouchers for all
to authenticated
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

create policy "vouchers own read"
on public.vouchers for select
to authenticated
using (client_id = public.current_client_id());
