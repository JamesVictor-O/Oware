-- Solana Pay transaction requests (PRD PL-2): an invoice's QR code that a wallet scans; the wallet asks
-- Oware for a ready-made payment and the payer approves it. Run after 20261212000000_direct_pay.sql.
--
-- mode 'request'  the wallet fetched our transaction from /api/solana-pay. It carries the memo
--                 "oware:<id>" and a reference key, so the payment is found by the reference.

alter table public.checkouts drop constraint if exists checkouts_mode_check;
alter table public.checkouts
  add constraint checkouts_mode_check check (mode in ('wallet', 'direct', 'request'));

create index if not exists checkouts_request_open
  on public.checkouts (privy_user_id, created_at desc)
  where mode = 'request' and status = 'open';
