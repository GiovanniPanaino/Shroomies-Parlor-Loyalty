create or replace function public.claim_visit_token(p_token_code text)
returns table (
  success boolean,
  message text,
  stamp_count int,
  voucher_code text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_client_id uuid;
  v_card_id uuid;
  v_token_id uuid;
  v_expires_at timestamptz;
  v_used_at timestamptz;
  v_today_count int;
  v_stamp_count int;
  v_next_stamp int;
  v_voucher_code text;
begin
  if v_user_id is null then
    raise exception 'You must be logged in to claim a visit.';
  end if;

  select role into v_role
  from public.profiles
  where id = v_user_id;

  if v_role is distinct from 'client' then
    raise exception 'Only client accounts can claim visit stickers.';
  end if;

  select id into v_client_id
  from public.clients
  where profile_id = v_user_id
    and active = true
  limit 1;

  if v_client_id is null then
    raise exception 'No active client record found.';
  end if;

  select id, expires_at, used_at
    into v_token_id, v_expires_at, v_used_at
  from public.visit_tokens
  where token_code = p_token_code
  for update;

  if v_token_id is null then
    raise exception 'That visit QR was not found.';
  end if;

  if v_used_at is not null then
    raise exception 'That visit QR has already been used.';
  end if;

  if v_expires_at <= now() then
    raise exception 'That visit QR has expired. Please ask for a fresh one.';
  end if;

  select count(*) into v_today_count
  from public.stamps
  where client_id = v_client_id
    and created_at >= date_trunc('day', now())
    and created_at < date_trunc('day', now()) + interval '1 day';

  if v_today_count > 0 then
    raise exception 'You already received a sticker today. See you next visit.';
  end if;

  select id into v_card_id
  from public.loyalty_cards
  where client_id = v_client_id
    and status = 'active'
  order by started_at desc
  limit 1
  for update;

  if v_card_id is null then
    raise exception 'No active loyalty card found.';
  end if;

  select count(*) into v_stamp_count
  from public.stamps
  where card_id = v_card_id;

  if v_stamp_count >= 10 then
    raise exception 'This loyalty card is already complete.';
  end if;

  v_next_stamp := v_stamp_count + 1;

  insert into public.stamps (client_id, card_id, token_id, stamp_number)
  values (v_client_id, v_card_id, v_token_id, v_next_stamp);

  update public.visit_tokens
  set used_at = now(),
      used_by_client_id = v_client_id
  where id = v_token_id;

  if v_next_stamp = 10 then
    update public.loyalty_cards
    set status = 'completed',
        completed_at = now()
    where id = v_card_id;

    v_voucher_code := 'SHROOM-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 6));

    insert into public.vouchers (client_id, card_id, voucher_code, status)
    values (v_client_id, v_card_id, v_voucher_code, 'unused');
  end if;

  return query
  select true, 'Sticker claimed successfully.', v_next_stamp, v_voucher_code;
end;
$$;

revoke all on function public.claim_visit_token(text) from public;
grant execute on function public.claim_visit_token(text) to authenticated;
