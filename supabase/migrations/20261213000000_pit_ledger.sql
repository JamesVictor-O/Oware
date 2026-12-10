-- The pits (PRD SP-2): every payment is sown into Spend, Dollars, US stocks and Gold.
-- All four start as USDC in the receiver's wallet, so the wallet balance alone can't say which pit
-- a dollar belongs to. This ledger does: one row per pit per payment, in USDC base units (6 decimals).
--
-- For stocks and gold, the ledger holds the USDC still waiting to be bought. Buying (SP-3) adds a
-- negative 'buy' row; the token then shows in the pit through the wallet balance.

create table if not exists public.pit_ledger (
  id             uuid primary key default gen_random_uuid(),
  privy_user_id  text not null references public.profiles (privy_user_id) on delete cascade,
  pit            text not null check (pit in ('spend', 'dollars', 'stocks', 'gold')),
  kind           text not null check (kind in ('sow', 'buy', 'cash_out', 'adjust')),
  -- Signed: sowing adds, buying and cashing out take away
  usdc_units     bigint not null,
  -- What caused it: the payment's transaction signature, a purchase or a cash-out id
  ref            text not null,
  created_at     timestamptz not null default now(),
  unique (ref, pit, kind)
);

create index if not exists pit_ledger_user on public.pit_ledger (privy_user_id, pit);
alter table public.pit_ledger enable row level security;

-- What each pit holds now, in USDC base units
create or replace view public.pit_balances
with (security_invoker = true) as
  select privy_user_id, pit, sum(usdc_units)::bigint as usdc_units
  from public.pit_ledger
  group by privy_user_id, pit;

grant select, insert, update, delete on public.pit_ledger to service_role;
grant select on public.pit_balances to service_role;
revoke all on public.pit_ledger, public.pit_balances from anon, authenticated;

-- Backfill: sow payments recorded before this migration with the split saved on each one.
-- Same rounding as splitAmount() in src/lib/split.ts: each pit rounds down, gold takes the remainder.
insert into public.pit_ledger (privy_user_id, pit, kind, usdc_units, ref, created_at)
select a.privy_user_id, p.pit, 'sow', p.units, a.signature, a.created_at
from public.activity a
cross join lateral (
  select
    a.amount_usdc * coalesce((a.split ->> 'spend')::int, 60) / 100   as spend,
    a.amount_usdc * coalesce((a.split ->> 'dollars')::int, 15) / 100 as dollars,
    a.amount_usdc * coalesce((a.split ->> 'stocks')::int, 15) / 100  as stocks
) s
cross join lateral (
  values ('spend', s.spend), ('dollars', s.dollars), ('stocks', s.stocks),
         ('gold', a.amount_usdc - s.spend - s.dollars - s.stocks)
) as p (pit, units)
where a.kind = 'in' and a.signature is not null
on conflict (ref, pit, kind) do nothing;
