-- Oware receiver profiles and the gas-sponsorship counter.
-- Only the server (service role) reads or writes these tables: RLS is on with no policies.

create table if not exists public.profiles (
  privy_user_id           text primary key,
  wallet_address          text not null,
  handle                  text not null unique
                          check (handle ~ '^[a-z0-9-]{3,20}$'
                                 and handle !~ '^-|-$'
                                 and handle not in ('app','pay','api','start','admin','oware','help')),
  home_currency           text not null check (home_currency in ('ngn','ghs','kes')),
  split                   jsonb not null
                          check ((split->>'spend')::int >= 10
                                 and (split->>'spend')::int + (split->>'dollars')::int
                                   + (split->>'stocks')::int + (split->>'gold')::int = 100),
  auto_invest             boolean not null default false,
  auto_invest_granted_at  timestamptz,
  created_at              timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Sponsored transactions per user per UTC day (Privy warns sponsorship can be drained).
create table if not exists public.sponsor_usage (
  privy_user_id  text not null,
  day            date not null default (now() at time zone 'utc')::date,
  count          int  not null default 0,
  primary key (privy_user_id, day)
);

alter table public.sponsor_usage enable row level security;

-- Atomically takes one sponsored-transaction slot. Returns false once the daily limit is reached.
create or replace function public.claim_sponsored_tx(p_user text, p_limit int default 20)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
begin
  insert into sponsor_usage as s (privy_user_id, day, count)
  values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (privy_user_id, day)
    do update set count = s.count + 1
    where s.count < p_limit
  returning s.count into new_count;
  return new_count is not null;
end;
$$;

revoke all on function public.claim_sponsored_tx(text, int) from public, anon, authenticated;

-- Newer Supabase projects don't grant table access by default. Only the server role gets it;
-- anon and authenticated (the public keys) get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.profiles, public.sponsor_usage to service_role;
grant execute on function public.claim_sponsored_tx(text, int) to service_role;
revoke all on public.profiles, public.sponsor_usage from anon, authenticated;
