-- Dashboard data: activity ledger, daily currency snapshots and invoice links.
-- Same model as profiles: RLS on with no policies; only the server (service role) reads or writes.

-- Everything that came in, went out or was put to work (PRD DB-1).
-- Amounts are USDC base units (6 decimals) so nothing is lost to rounding.
create table if not exists public.activity (
  id               uuid primary key default gen_random_uuid(),
  privy_user_id    text not null references public.profiles (privy_user_id) on delete cascade,
  kind             text not null check (kind in ('in', 'out', 'sow')),
  amount_usdc      bigint not null check (amount_usdc >= 0),
  -- Who or what: "Northside Studio, London", "Cash out to GTBank ••4821"
  title            text not null,
  -- Plain-English detail: "Paid £136.40 in BONK · sown 4 ways"
  detail           text,
  -- Payments: what the payer used and the split applied to this payment
  token_symbol     text,
  split            jsonb,
  stocks_waiting   boolean not null default false,
  signature        text unique,
  created_at       timestamptz not null default now()
);

create index if not exists activity_user_time on public.activity (privy_user_id, created_at desc);
alter table public.activity enable row level security;

-- One row per currency per UTC day: what 1 USD (USDC) was worth.
-- CoinGecko charts NGN directly; GHS and KES only have spot prices, so Oware keeps its own history (PRD DB-4).
create table if not exists public.fx_snapshots (
  currency    text not null,
  day         date not null,
  usd_rate    numeric not null check (usd_rate > 0),
  created_at  timestamptz not null default now(),
  primary key (currency, day)
);

alter table public.fx_snapshots enable row level security;

-- Invoice links (PRD PL-1): a fixed amount in the receiver's currency, with a note and optional expiry.
create table if not exists public.invoices (
  id             text primary key,
  privy_user_id  text not null references public.profiles (privy_user_id) on delete cascade,
  amount         numeric not null check (amount > 0),
  currency       text not null check (currency in ('ngn', 'ghs', 'kes')),
  note           text not null check (char_length(note) between 1 and 120),
  expires_at     timestamptz,
  paid_at        timestamptz,
  created_at     timestamptz not null default now()
);

create index if not exists invoices_user_time on public.invoices (privy_user_id, created_at desc);
alter table public.invoices enable row level security;

grant select, insert, update, delete on public.activity, public.fx_snapshots, public.invoices to service_role;
revoke all on public.activity, public.fx_snapshots, public.invoices from anon, authenticated;
