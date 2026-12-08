@AGENTS.md

# Oware: working notes for Claude Code

Read `docs/Oware-PRD.pdf` for the product. Requirement IDs (CO-1, SP-3 …) come from it.

## Rules

- **Never commit keys.** `COINGECKO_API_KEY` lives in `.env.local`. CoinGecko is called only from server code (`src/lib/coingecko`, `import "server-only"`).
- **Attribution:** every screen that shows CoinGecko data renders `<CoingeckoAttribution />`.
- **Never guess a Solana mint address.** Confirm tokens via CoinGecko (`/rwas/list`, onchain token info) and put them in env vars.
- **Money maths:** USDC in base units (`bigint`, 6 decimals) for anything that moves funds; `number` only for display.
- **Copy:** no crypto jargon in the receiver UI ("swap", "slippage", "route"). Lead with the local currency. Every refusal explains why in one sentence.

## Design

- Brand tokens are in `src/app/globals.css` (`bg-soil`, `bg-lime`, `bg-board`, `bg-gold`, `bg-clay`, `font-display` …). Don't add new colours.
- Lime is the one accent. Use it for the primary action and active state, not decoration.
- Animate with the primitives in `src/components/motion` (`Rise`, `Stagger`/`RiseItem`, `AnimatedNumber`, `press`). Short and springy; nothing bouncy on money screens. `MotionConfig reducedMotion="user"` is set globally.
- Shared-element moves use `layoutId` (see the currency switch and nav pill).

## Next.js 16

Cache Components are on: read `params`, `cookies()` or uncached data inside `<Suspense>` (see `src/app/pay/[handle]/page.tsx`). `PageProps<"/route">` and `LayoutProps` are global helper types.

## Commands

`npm run dev` · `npm run build` · `npm run lint`

## CoinGecko tooling (optional)

```
npx skills add coingecko/skills -g -y
claude mcp add --transport http coingecko https://mcp.pro-api.coingecko.com/mcp
claude mcp add --transport http coingecko-docs https://docs.coingecko.com/mcp
```
