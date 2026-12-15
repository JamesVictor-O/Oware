<p align="center">
  <img src="docs/screenshots/landing.png" alt="Oware" width="720" />
</p>

# Oware

**Get paid in any token, keep your money's value, and spend in your own currency only when you need to.**

Oware (oh-WAH-ray, named after the pan-African seed-sowing game) is a Solana payments app for African freelancers and remote workers who earn from clients around the world.

1. You share one payment link priced in **your** currency (naira, cedi, shilling) or in US dollars.
2. Your client sees the price in **theirs** and pays with **any token they hold**. Risky tokens are refused, with a reason.
3. The money lands as **USDC** and is **split automatically** by your rules: Spend (ready to cash out), Dollars, US stocks and Gold. Stocks are bought only at fair prices.
4. Everything is shown in your local currency, so you always know what your money is really worth.

> Built for the **CoinGecko API × Superteam Solana hackathon**, Consumer Apps track (1–15 Dec 2026).
> Full product spec: [`docs/Oware-PRD.pdf`](docs/Oware-PRD.pdf)

---

## Screenshots

| Dashboard | Payer checkout |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Checkout](docs/screenshots/checkout.png) |

---

## How CoinGecko API is used

**In one line:** CoinGecko is Oware's pricing and safety layer. It turns every invoice into an exact USDC amount, prices whatever token the client pays with, refuses tokens that can be frozen or can't be traded, finds the tokenized stock and gold, decides when they're fairly priced to buy, and values everything in the receiver's own currency.

CoinGecko data makes the key decision on both sides of every payment. All calls run on the server ([`src/lib/coingecko`](src/lib/coingecko)), so the key never reaches the browser.

| Feature | What CoinGecko decides | Endpoint |
| --- | --- | --- |
| Two-currency checkout | How many pounds the payer owes for ₦50,000 (or $25), and the exact USDC the receiver gets | `/simple/price` (`vs_currencies=ngn,gbp,…`) |
| Any-token payment | How much SOL, BONK or another Solana token covers it | `/onchain/simple/networks/solana/token_price/{mints}` |
| Token safety check | Is there enough liquidity? Is ownership too concentrated? Can it be frozen? | `/onchain/networks/solana/tokens/{mint}/pools`, `/onchain/networks/solana/tokens/{mint}/info` |
| Stock and gold pits | Which tokenized asset to buy, and what it costs on Solana right now (compared with the real share price for the fair-price rule) | `/rwas/list`, `/rwas/markets`, `/rwas/{id}`, `/onchain/simple/networks/solana/token_price/{mints}` |
| Local-currency dashboard | What every pit is worth in ₦, ₵ or KSh, and how much the stock and gold pits grew in 24 hours | `/simple/price`, `/onchain/simple/networks/solana/token_price/{mints}`, `/exchange_rates` (cross-check) |
| Fair cash-out | The market rate for ₦/₵/KSh, and whether the off-ramp's rate is close to it | `/simple/price` |
| Currency history | How the naira moved against the dollar this month | `/coins/usd-coin/market_chart` (NGN); daily snapshots of `/simple/price` for GHS and KES |

### Where every rate comes from

Every currency rate in Oware is live CoinGecko data, fetched on the server and refreshed about every 30 seconds:

- **Dollar to ₦ / ₵ / KSh:** [`usdRates()`](src/lib/fx.ts) asks `/simple/price` what one USDC is worth in `ngn`, `ghs`, `kes` and `usd`, then divides by USDC's own dollar price so a tiny de-peg doesn't skew local figures. The dashboard, the currency switch and both cash-out options use it.
- **Payer's currency (£, €, $…):** the same `/simple/price` call, with the payer's currency added.
- **Cross-check:** `npm run verify:coingecko` compares these rates with CoinGecko's `/exchange_rates` (fiat priced through BTC) on every run. On 14 Dec 2026 both gave ₦1,378.29, ₵11.87 and KSh 130.24 per dollar.

This is CoinGecko's market rate. Nigeria's parallel (street) rate can differ from it, which is why bank cash-outs show the off-ramp's rate beside it, labelled "Fair" or "x% below market".

What doesn't come from CoinGecko:
- **The bank rate** on the cash-out page is a sandbox quote: CoinGecko's rate minus 0.6%, labelled as such, until a licensed off-ramp partner provides a real one.
- **The real S&P 500 share price** for the fair-price rule comes from Finnhub, with Pyth as a fallback. CoinGecko's RWA data covers the tokens' markets, not the underlying share.
- **Swap routes** come from Jupiter.

### Token safety rules (CO-3)

A payer's token is refused, with a one-sentence reason, if any of these hold ([`src/lib/token-check.ts`](src/lib/token-check.ts)):

| Rule | Source | Example refusal |
| --- | --- | --- |
| Less than $50,000 of liquidity across its top pools | `/onchain/…/tokens/{mint}/pools` | "There isn't enough trading for POTY to swap it at a fair price." |
| Its creator can freeze it (`freeze_authority: "yes"`) | `/onchain/…/tokens/{mint}/info` | "X can be frozen by its creator, so we can't accept it safely." |
| The top 10 wallets hold more than 60% of supply | `/onchain/…/tokens/{mint}/info` | "10 wallets hold 71% of X, so its price could drop suddenly." |
| CoinGecko has no market data for it | any of the above | "We can't find market data for this token, so we can't accept it." |

USDC and SOL are trusted directly. The thresholds are starting values in `RULES`.

### Verification with live data

`npm run verify:coingecko` runs every endpoint above through the app's own server code and checks the answers against independent sources: two endpoints must agree on a price, stablecoins must sit near $1, charts must be fresh, and the app's routes must match direct calls. It also confirms the API key never reaches browser code, then writes an evidence report with raw response samples to [`docs/evidence/coingecko-verification.md`](docs/evidence/coingecko-verification.md).

Latest run (10 Dec 2026, Analyst plan): **19 passed, 0 failed**.

| Area | Evidence |
| --- | --- |
| Fiat prices | 1 USDC = ₦1,367.25 · ₵11.94 · KSh 130.05 · £0.7741; `/exchange_rates` and `/simple/price` agree to 0.00% |
| History | 721 hourly NGN points over 30 days, newest under an hour old; naira −1.57% against the dollar this month |
| Onchain prices | SOL, BONK and JUP onchain prices within 0.6% of CoinGecko's aggregated prices; mints read from `/coins/{id}` |
| Token safety | BONK accepted; four brand-new tokens from `new_pools` refused, each with a reason |
| Stocks and gold | 1,913 RWAs listed; the configured stock and gold mints are confirmed among CoinGecko's Solana tokens; PAXG within 0.1% of gold |
| Checkout quote | ₦50,000 → exactly 36.569757 USDC → £28.31, matching an independent calculation |
| Key safety | 234 browser files scanned: no key and no key header |

The script caught one real bug: `/info` reports authorities as `"yes"`/`"no"`, and the first version of the rule treated `"no"` as freezable, refusing tokens like BONK. It's fixed, and the script now checks it against live data.

To rerun it, keep `npm run dev` running (for the app routes) and run `VERIFY_HANDLE=<an onboarded handle> npm run verify:coingecko`. It exits with an error if any check fails.

CoinGecko data is credited as **"Data by Coingecko API"** wherever it appears, following the [attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- **USDC on Solana** is the settlement asset. Every payment lands in the receiver's own wallet (a Privy embedded wallet created at sign-up), and the receiver's split is recorded with it.
- **Two ways to pay** on every link:
  - **Connect a wallet** (Phantom, Solflare, Backpack via Privy). The payer picks any token they hold and signs **one transaction**: a **Jupiter** swap into USDC, then an exact transfer of the amount owed to the receiver, with a memo `oware:<checkout id>`. Jupiter's `/build` is exact-input only, so the swap carries a small buffer; the transfer is exact, and if the swap comes up short the whole transaction reverts. The receiver can never be underpaid, and any change stays with the payer.
  - **Pay without connecting.** A **Solana Pay** QR code (recipient, exact USDC amount, a unique reference key and memo) for phone wallets, or the address and amount to copy into any wallet or exchange. Exchange withdrawals can't carry a reference, so each request gets a unique amount (an extra 0.0001 to 0.0099 USDC) and the server matches the transfer by that amount.
- **Share as a QR code or Solana Pay (PL-2).** On the Links page, every link has a QR code that opens the checkout page. Invoices also get a **Solana Pay** QR: a *transaction request* (`solana:https://…/api/solana-pay?handle=…&invoice=…`). The payer scans it with Phantom or Solflare; the wallet sends Oware its address, and Oware prices the invoice live on CoinGecko, picks a token the payer can use (USDC, else SOL, else their most valuable accepted token) and returns the same one-signature payment as the checkout page, with a reference key. Nothing calls Oware back after the wallet sends, so the payment is found by that reference while the QR is on screen, and whenever the receiver opens the dashboard. Wallets must reach the server over HTTPS, so this works on the deployed site, not on localhost. The payer's checkout page offers both kinds of QR: **Pay with USDC** (a transfer request: the wallet sends the exact USDC with no connect step) and **Pay with SOL or another token** (a transaction request: the wallet first shares its address, then pays with SOL, BONK or another accepted token, converted to exact USDC in the same transaction). **Copy and send** stays USDC-only, because a plain transfer can't convert anything.
- **The payer chooses the wallet.** Only a wallet picked through the page's Connect button is used. Wallets the browser reconnects silently, or a signed-in receiver's own Oware wallet, are ignored. The header names the wallet (for example "Phantom · 5AbK…dWGW") with a Switch button. If the wallet is empty or can't cover the payment, the page offers the QR/address route or another wallet instead of a dead end.
- **Every payment is sown into the pits (SP-2).** When a payment is verified, it's split by the receiver's rules at that moment and written to a pit ledger in USDC base units, idempotent on the transaction signature. All four pits start as USDC in the same wallet, so the ledger says which pit each dollar belongs to. USDC sent to the wallet outside Oware counts as Spend; USDC that leaves outside Oware comes out of Spend first, then Dollars. The receiver's activity shows the result in their currency, for example "Paid £28.31 in BONK · ₦30,000 ready to spend".
- **On-chain verification:** a payment is recorded only after the server reads the confirmed transaction and checks that the receiver's USDC went up by the full amount. Each transaction can pay one checkout, once.
- **Tokenized US stocks and gold on Solana** fill the investment pits (SPYx and XAUt0, chosen from CoinGecko's RWA data). Each new slice waits in USDC, then Oware buys it with a Jupiter swap (SP-3):
  - **Gold** is bought at the market price.
  - **US stocks** are bought only during the regular US session, and only when the token's CoinGecko price is within 1% of the real share price (from **Finnhub**, with **Pyth** Pro as a second source; Finnhub's market status also covers US holidays). Otherwise the slice keeps waiting with a one-sentence reason, for example "Waiting for a fair price. The US market is closed."
  - Buys are signed on the server by Oware's Privy signer, which the receiver allows during onboarding ("Allow fair-price buying"). Its policy only permits Jupiter and token-account instructions, and Privy pays the fees (at most 20 a day per receiver).
  - A buy runs when a payment lands, when the receiver opens the dashboard, from a **Buy now** button on the Pits page, and from a daily cron after the US open. Each buy first reserves the waiting USDC in Postgres under a lock, so the same slice can't be bought twice; a failed swap releases it.
- **Cash out (CA-1, CA-2)** takes from Spend first, then Dollars, and never sells stocks or gold:
  - **To another wallet (real):** the receiver enters an amount in their currency and a Solana address. The server builds an exact USDC transfer with a memo `oware:<withdrawal id>`, the receiver signs it with their Oware wallet, and the server records it only after reading the confirmed transaction. Oware's server signer can't do this: its policy denies token transfers, so only the receiver can move money out. If the wallet has no SOL for the fee, Privy sponsors it. The address is checked first: not a token account, not the receiver's own wallet.
  - **To a bank (sandbox):** priced at a simulated off-ramp rate shown beside CoinGecko's market rate ("Fair" or "x% below market"), in naira, cedi or shilling. It's recorded and listed as "Sandbox · no money moved"; the pits don't change. A licensed off-ramp partner (CA-3) replaces this.
- Transactions are built with **@solana/kit** and the `@solana-program/*` clients.

## API routes

**Checkout (public)**

| Route | Purpose |
| --- | --- |
| `GET /api/checkout/quote?handle=…&invoice=…\|amount=…&payer=gbp[&wallet=…]` | Receiver amount → exact USDC → payer currency. With a wallet: its tokens, the amount of each needed and an accept/refuse verdict |
| `POST /api/checkout/build` | Unsigned transaction for the payer's wallet: Jupiter swap to USDC, exact transfer, memo |
| `POST /api/checkout/confirm` | Verifies a wallet payment on-chain, records it, marks the invoice paid |
| `POST /api/checkout/direct` | "Pay without connecting": address, unique USDC amount and Solana Pay link |
| `GET /api/checkout/direct?id=…` | Looks for that payment on-chain; returns the receipt once it lands |
| `GET, POST /api/solana-pay?handle=…&invoice=…` | Solana Pay transaction request, called by the payer's wallet: `{ label, icon }`, then `{ account }` → a ready-made payment |
| `GET /api/token-check?mint=…` | Accept or refuse a token, with a plain-English reason |
| `GET /api/rates?vs=ngn,ghs,kes` | What 1 USDC is worth in each currency |
| `GET /api/fx/month?cur=ngn` | How the local currency moved against the dollar this month |

**Receiver (signed in with Privy)**

| Route | Purpose |
| --- | --- |
| `GET /api/portfolio` | The four pits and their value in USD and the home currency |
| `GET /api/activity` | Payments in and out, with today's and this month's totals |
| `GET, POST /api/invoices` | Invoice links: amount in local currency or US dollars, note, optional expiry |
| `GET /api/profile/me`, `POST, PATCH /api/profile` | Handle, home currency and split |
| `POST /api/profile/auto-invest` | Turn automatic investing on or off (needs Oware's signer on the wallet) |
| `GET /api/handle?name=…` | Is a handle free? |
| `GET /api/assets?type=etf\|commodity` | Tokenized stock and gold candidates on Solana, deepest market first |
| `GET /api/solana-pay/status?invoice=…` | Finds and records Solana Pay payments for an invoice (polled while its QR code is open) |
| `POST /api/pits/buy` | Buy waiting stock and gold slices now, if it's fair; each slice that keeps waiting says why |
| `GET /api/cashout` | The receiver's sandbox banks and recent cash-outs |
| `POST /api/cashout/wallet` | Unsigned USDC transfer to another Solana wallet, for the receiver to sign |
| `POST /api/cashout/wallet/confirm` | Verifies the transfer on-chain, takes it from Spend then Dollars, adds it to Activity |
| `POST /api/cashout/bank` | Records a sandbox bank cash-out (no money moves) |

## Setup

Requirements: Node 20+, a CoinGecko API key, a Privy app and a Supabase project.

```bash
git clone https://github.com/JamesVictor-O/Oware.git
cd Oware
npm install --legacy-peer-deps
cp .env.example .env.local   # fill in the keys below
npm run dev                  # http://localhost:3000
```

Environment (see [`.env.example`](.env.example) for every variable):

| Variable | What it's for |
| --- | --- |
| `COINGECKO_API_KEY`, `COINGECKO_API_PLAN` | Prices, token checks, RWA data (server only) |
| `NEXT_PUBLIC_PRIVY_APP_ID`, `PRIVY_APP_SECRET` | Sign-in, embedded wallets and payer wallet connect |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database (server only; use the secret key, not the anon key) |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Mainnet RPC. Use a dedicated one (Helius, Triton) for real traffic |
| `JUPITER_API_KEY` | Optional. Without it Jupiter allows 0.5 requests a second |
| `NEXT_PUBLIC_STOCKS_MINT`, `NEXT_PUBLIC_GOLD_MINT` | Tokenized assets for the pits. Pick them from `GET /api/assets`; never type a mint by hand |
| `FINNHUB_API_KEY`, `STOCKS_REFERENCE_SYMBOL` | Real share price for the fair-price rule (free key from finnhub.io; `SPY` for SPYx). Without a working source, stock slices keep waiting |
| `PYTH_API_KEY`, `PYTH_STOCKS_FEED_ID` | Optional second source (Pyth Pro; US stock feeds need a paid grant, SPY is feed 1398) |
| `STOCKS_MAX_PREMIUM_PCT` | Most the stocks token may cost above the real share before Oware waits (default 1) |
| `CRON_SECRET` | Protects the daily currency snapshot job and the daily retry of waiting buys |

Database: run the files in [`supabase/migrations`](supabase/migrations) **in order** in the Supabase SQL editor:

1. `20261209000000_profiles.sql`: receiver profiles
2. `20261210000000_dashboard.sql`: activity, currency snapshots, invoices
3. `20261211000000_checkouts.sql`: checkouts
4. `20261212000000_direct_pay.sql`: pay without connecting
5. `20261213000000_pit_ledger.sql`: the pit ledger (and a backfill of payments already recorded)
6. `20261214000000_pit_buys.sql`: safe reservations for stock and gold buys
7. `20261215000000_withdrawals.sql`: cash-outs to a wallet or (sandbox) bank
8. `20261216000000_solana_pay_requests.sql`: Solana Pay invoice payments
9. `20261217000000_usd_invoices.sql`: invoices priced in US dollars

Scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, `npm run start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run verify:coingecko` | Live CoinGecko verification and evidence report (see above) |
| `npm run test:signer` | Checks Oware's Privy signer policy for automatic investing |

Pages:

- `/` landing page
- `/start` sign-in and onboarding
- `/app` receiver dashboard
- `/pay/<handle>` standing payment link; `/pay/<handle>?invoice=<id>` an invoice

## Tech stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · [Motion](https://motion.dev) · Privy (auth, embedded and external Solana wallets) · Supabase (Postgres) · @solana/kit · Jupiter Swap API V2 · Solana Pay · CoinGecko API

## Project structure

```
src/
  app/                 pages and API routes
  components/
    brand/             logo, CoinGecko attribution
    motion/            shared animation primitives (Rise, Stagger, AnimatedNumber, press)
    onboarding/        sign-up: handle, home currency, split
    dashboard/         receiver web app
    pay/               payer checkout: connected wallet and pay without connecting
  lib/
    checkout/          quotes, transaction building, on-chain verification, direct payments
    coingecko/         server-only API client and endpoints
    db/                Supabase client and queries
    privy/             Privy client and server helpers
    solana/            constants, RPC, wallet balances
    jupiter.ts         Jupiter Swap API V2 client
    portfolio.ts       the four pits, valued live
    fx.ts              local currency rates and monthly change
    currencies.ts      supported currencies and formatting
    split.ts           split rules and the fair-price rule
    token-check.ts     token acceptance rules
    sample-data.ts     sample data for the landing page
scripts/               verify-coingecko.ts, test-signer.ts
supabase/migrations/   database schema
docs/                  PRD, brand notes, screenshots
  evidence/            live verification reports
```

## Status

Built from 1 Dec 2026 for the hackathon.

- **Done:** landing page, sign-in and onboarding with an embedded wallet, the receiver dashboard on live CoinGecko prices, wallet balances and Supabase, invoice links, checkout with both payment modes, automatic splitting of every payment into the four pits, fair-price buying of stocks and gold, cash-out to another wallet (real) or a bank (sandbox), QR and Solana Pay sharing, and a live CoinGecko verification suite.
- **Next:** recording "pay without connecting" payments even after the payer closes the page (a chain webhook), value-over-time charts, notifications and a licensed bank off-ramp.

## Disclaimer

Oware is a hackathon project. It is not financial advice, and cash-out in the demo uses a sandbox or simulated payout.
