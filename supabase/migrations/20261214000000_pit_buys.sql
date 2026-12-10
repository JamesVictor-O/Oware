-- Buying the stock and gold slices (PRD SP-3).
-- A buy first reserves the pit's waiting USDC with a negative 'buy' row, then swaps on Solana.
-- The reservation runs under a per-user, per-pit lock so two triggers (a payment landing, the
-- dashboard opening, the cron) can never spend the same waiting USDC twice.
-- If the swap fails, the server deletes the reservation and the USDC is waiting again.

create or replace function public.reserve_pit_buy(
  p_user text,
  p_pit  text,
  p_ref  text,
  p_max  bigint,  -- the most the wallet can actually cover right now
  p_min  bigint   -- don't bother below this (fees and dust)
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  waiting bigint;
  units   bigint;
begin
  if p_pit not in ('stocks', 'gold') then
    raise exception 'only stocks and gold are bought';
  end if;

  perform pg_advisory_xact_lock(hashtext('pit_buy:' || p_user || ':' || p_pit));

  select coalesce(sum(usdc_units), 0) into waiting
  from pit_ledger where privy_user_id = p_user and pit = p_pit;

  units := least(waiting, p_max);
  if units < p_min then
    return 0;
  end if;

  insert into pit_ledger (privy_user_id, pit, kind, usdc_units, ref)
  values (p_user, p_pit, 'buy', -units, p_ref);
  return units;
end;
$$;

revoke all on function public.reserve_pit_buy(text, text, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.reserve_pit_buy(text, text, text, bigint, bigint) to service_role;
