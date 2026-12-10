-- Checkouts (PRD CO-1 to CO-6): one row per payment attempt.
-- The server prices it, builds the transaction (memo "oware:<id>"), then verifies it on-chain
-- before recording the activity row. Same model as the other tables: only the service role reads or writes.

create table if not exists public.checkouts (
  id               text primary key,
  privy_user_id    text not null references public.profiles (privy_user_id) on delete cascade,
  invoice_id       text references public.invoices (id) on delete set null,
  receiver_wallet  text not null,
  payer_wallet     text not null,
  -- What the payer spends: the token, and the most of it the transaction may use (base units, up to u64)
  pay_mint         text not null,
  pay_symbol       text not null,
  pay_units        numeric(20, 0) not null check (pay_units > 0),
  -- What the receiver gets: exact USDC base units, and the local amount it equals
  usdc_units       bigint not null check (usdc_units > 0),
  amount           numeric not null check (amount > 0),
  currency         text not null,
  -- What the payer saw in their own currency
  payer_currency   text not null,
  payer_amount     numeric not null,
  status           text not null default 'open' check (status in ('open', 'paid')),
  signature        text unique,
  created_at       timestamptz not null default now(),
  paid_at          timestamptz
);

create index if not exists checkouts_user_time on public.checkouts (privy_user_id, created_at desc);
alter table public.checkouts enable row level security;

grant select, insert, update, delete on public.checkouts to service_role;
revoke all on public.checkouts from anon, authenticated;
