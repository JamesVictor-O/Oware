-- Cash out (PRD CA-1, CA-2): money leaving the pits, to another Solana wallet or to a bank.
-- Wallet withdrawals are real USDC transfers the receiver signs. Bank cash-outs are simulated until
-- an off-ramp partner is connected (CA-3): they're recorded here but move no money and never touch the pits.

create table if not exists public.withdrawals (
  id             text primary key,                       -- wd_<12 hex>
  privy_user_id  text not null references public.profiles (privy_user_id) on delete cascade,
  kind           text not null check (kind in ('wallet', 'bank')),
  status         text not null check (status in ('open', 'sent', 'simulated')),
  -- USDC base units, and where they come from (CA-2: Spend first, then Dollars)
  usdc_units     bigint not null check (usdc_units > 0),
  from_spend     bigint not null check (from_spend >= 0),
  from_dollars   bigint not null check (from_dollars >= 0),
  -- A Solana address, or a bank label such as "GTBank ••4821"
  destination    text not null,
  -- What the receiver asked for, in their currency, and the rate used
  local_amount   numeric not null check (local_amount > 0),
  currency       text not null,
  rate           numeric not null check (rate > 0),
  signature      text unique,
  created_at     timestamptz not null default now(),
  completed_at   timestamptz,
  check (from_spend + from_dollars = usdc_units)
);

create index if not exists withdrawals_user_time on public.withdrawals (privy_user_id, created_at desc);
alter table public.withdrawals enable row level security;

grant select, insert, update, delete on public.withdrawals to service_role;
revoke all on public.withdrawals from anon, authenticated;
