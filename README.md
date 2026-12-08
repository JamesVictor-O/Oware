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

- **Solana Pay** payment links and QR codes.
- **One transaction per payment:** the payer's token is swapped through **Jupiter** (exact-output) into the exact USDC amount and delivered to the receiver's vault.
- **USDC on Solana** is the settlement asset; the receiver's split is applied to every payment.
- **Tokenized US stocks and gold on Solana** fill the investment pits, bought only when the token trades close to the real asset price.
- **Wallets:** Phantom, Solflare, Backpack and others via Wallet Standard.

## API routes

| Route | Purpose |
| --- | --- |
| `GET /api/quote?amount=50000&currency=ngn&payer=gbp&mints=…` | Invoice → USDC → payer currency, plus the amount of each token |
| `GET /api/token-check?mint=…` | Accept or refuse a token, with a plain-English reason |
| `GET /api/rates?vs=ngn,ghs,kes` | What 1 USDC is worth in each currency |

## Setup

Requirements: Node 20+ and a CoinGecko API key.

```bash
git clone https://github.com/JamesVictor-O/Oware.git
cd Oware
npm install
cp .env.example .env.local   # add your COINGECKO_API_KEY
npm run dev                  # http://localhost:3000
```

Pages:

- `/` landing page
- `/app` receiver dashboard
- `/pay/tolu` payer checkout

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · [Motion](https://motion.dev) · Solana web3.js and Wallet Adapter · Jupiter · CoinGecko API

## Project structure

```
src/
  app/                 pages and API routes
  components/
    brand/             logo, CoinGecko attribution
    motion/            shared animation primitives (Rise, Stagger, AnimatedNumber, press)
    dashboard/         receiver web app
    pay/               payer checkout
  lib/
    coingecko/         server-only API client and endpoints
    solana/            constants (USDC mint, Jupiter, pit assets)
    currencies.ts      supported currencies and formatting
    split.ts           split rules and the fair-price rule
    token-check.ts     token acceptance rules
    sample-data.ts     SAMPLE data used by the UI until live wiring lands
docs/                  PRD, brand notes, screenshots
```

## Status

Built from 1 Dec 2026 for the hackathon. The UI currently uses sample data (`src/lib/sample-data.ts`); the CoinGecko routes are live. See the build plan in the PRD.

## Disclaimer

Oware is a hackathon project. It is not financial advice, and cash-out in the demo uses a sandbox or simulated payout.
