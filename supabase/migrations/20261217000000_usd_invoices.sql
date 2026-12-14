-- Invoice links can be priced in US dollars as well as the launch currencies.
alter table public.invoices drop constraint if exists invoices_currency_check;
alter table public.invoices
  add constraint invoices_currency_check check (currency in ('ngn', 'ghs', 'kes', 'usd'));
