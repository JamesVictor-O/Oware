-- "Pay without connecting": the payer scans a Solana Pay QR or copies the address and sends USDC
-- themselves. Run after 20261211000000_checkouts.sql.
--
-- mode 'wallet'  the payer connected a wallet and signed our transaction (memo "oware:<id>")
-- mode 'direct'  the payer sent USDC on their own. Matched by the Solana Pay reference key, or,
--                for exchange withdrawals that can't carry one, by a unique USDC amount.

alter table public.checkouts
  add column if not exists mode text not null default 'wallet' check (mode in ('wallet', 'direct')),
  add column if not exists reference text unique,
  add column if not exists expires_at timestamptz;

-- Unknown until the money arrives
alter table public.checkouts alter column payer_wallet drop not null;

-- The unique-amount match looks up open direct checkouts by receiver and amount
create index if not exists checkouts_direct_open
  on public.checkouts (receiver_wallet, usdc_units)
  where mode = 'direct' and status = 'open';
