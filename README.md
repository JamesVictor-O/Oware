<p align="center">
  <img src="docs/screenshots/landing.png" alt="Oware" width="720" />
</p>

# Oware

**Get paid in any token, keep your money's value, and spend in your own currency only when you need to.**

Oware (oh-WAH-ray, named after the pan-African seed-sowing game) is a Solana payments app for African freelancers and remote workers who earn from clients around the world.

1. You share one payment link priced in **your** currency (naira, cedi, shilling).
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

CoinGecko data makes the key decision on both sides of every payment. All calls run on the server ([`src/lib/coingecko`](src/lib/coingecko)), so the key never reaches the browser.

| Feature | What CoinGecko decides | Endpoint |
| --- | --- | --- |
| Two-currency checkout | How many pounds the payer owes for ₦50,000 | `/simple/price` (`vs_currencies=ngn,gbp,…`) |
| Any-token payment | How much SOL, BONK or another Solana token covers it | `/onchain/simple/networks/solana/token_price/{mints}` |
| Token safety check | Is there enough liquidity? Is ownership too concentrated? Can it be frozen? | `/onchain/networks/solana/tokens/{mint}/pools`, `/onchain/networks/solana/tokens/{mint}/info` |
| Stock and gold pits | Which tokenized asset to buy, and whether its price is fair | `/rwas/list`, `/rwas/markets`, `/rwas/{id}` |
| Local-currency dashboard | What every pit is worth in ₦, ₵ or KSh | `/simple/price`, `/exchange_rates` |
| Fair cash-out | Is the off-ramp's rate close to the market rate? | `/simple/price` |

CoinGecko data is credited as **"Data by Coingecko API"** wherever it appears, following the [attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- **USDC on Solana** is the settlement asset. Every payment lands in the receiver's own wallet (a Privy embedded wallet created at sign-up), and the receiver's split is recorded with it.
- **Two ways to pay** on every link:
  - **Connect a wallet** (Phantom, Solflare, Backpack via Privy). The payer picks any token they hold and signs **one transaction**: a **Jupiter** swap into USDC, then an exact transfer of the amount owed to the receiver, with a memo `oware:<checkout id>`. Jupiter's `/build` is exact-input only, so the swap carries a small buffer; the transfer is exact, and if the swap comes up short the whole transaction reverts. The receiver can never be underpaid, and any change stays with the payer.
  - **Pay without connecting.** A **Solana Pay** QR code (recipient, exact USDC amount, a unique reference key and memo) for phone wallets, or the address and amount to copy into any wallet or exchange. Exchange withdrawals can't carry a reference, so each request gets a unique amount (an extra 0.0001 to 0.0099 USDC) and the server matches the transfer by that amount.
- **On-chain verification:** a payment is recorded only after the server reads the confirmed transaction and checks that the receiver's USDC went up by the full amount. Each transaction can pay one checkout, once.
- **Tokenized US stocks and gold on Solana** fill the investment pits, chosen from CoinGecko's RWA data. Automatic buying at fair prices is on the roadmap; until then those shares are held in USDC and marked "Waiting for a fair price".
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
| `GET /api/token-check?mint=…` | Accept or refuse a token, with a plain-English reason |
| `GET /api/rates?vs=ngn,ghs,kes` | What 1 USDC is worth in each currency |
| `GET /api/fx/month?cur=ngn` | How the local currency moved against the dollar this month |

**Receiver (signed in with Privy)**

| Route | Purpose |
| --- | --- |
| `GET /api/portfolio` | The four pits and their value in USD and the home currency |
| `GET /api/activity` | Payments in and out, with today's and this month's totals |
| `GET, POST /api/invoices` | Invoice links: amount in local currency, note, optional expiry |
| `GET /api/profile/me`, `POST, PATCH /api/profile` | Handle, home currency and split |
| `POST /api/profile/auto-invest` | Turn automatic investing on or off (needs Oware's signer on the wallet) |
| `GET /api/handle?name=…` | Is a handle free? |
| `GET /api/assets?type=etf\|commodity` | Tokenized stock and gold candidates on Solana, deepest market first |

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
| `CRON_SECRET` | Protects the daily currency snapshot job |

Database: run the files in [`supabase/migrations`](supabase/migrations) **in order** in the Supabase SQL editor:

1. `20261209000000_profiles.sql`: receiver profiles
2. `20261210000000_dashboard.sql`: activity, currency snapshots, invoices
3. `20261211000000_checkouts.sql`: checkouts
4. `20261212000000_direct_pay.sql`: pay without connecting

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
supabase/migrations/   database schema
docs/                  PRD, brand notes, screenshots
```

## Status

Built from 1 Dec 2026 for the hackathon.

- **Done:** landing page, sign-in and onboarding with an embedded wallet, the receiver dashboard on live CoinGecko prices, wallet balances and Supabase, invoice links, and checkout with both payment modes.
- **Next:** recording "pay without connecting" payments even after the payer closes the page (a chain webhook), automatic stock and gold buying at fair prices, value-over-time charts, notifications and real cash-out.

## Disclaimer

Oware is a hackathon project. It is not financial advice, and cash-out in the demo uses a sandbox or simulated payout.
