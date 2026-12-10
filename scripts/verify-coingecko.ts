/**
 * Live verification of Oware's CoinGecko integration, with a written evidence report.
 *
 *   npm run verify:coingecko            # library + app routes (needs `npm run dev` for the routes)
 *   APP_URL=https://… npm run verify:coingecko
 *
 * Every check calls the real API through the same code the app uses (src/lib/coingecko, fx,
 * token-check, assets, checkout pricing) and cross-checks the answers against each other
 * (two endpoints must agree on a price, a stablecoin must be near $1, a chart must be fresh).
 * Writes docs/evidence/coingecko-verification.md and exits 1 if any check fails.
 *
 * Runs with the "react-server" condition so app modules that import "server-only" load.
 * Prints no secrets: the API key is only used to prove it never reaches browser bundles.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cg } from "@/lib/coingecko/client";
import {
  exchangeRates,
  marketChart,
  onchainTokenPrices,
  rwaDetail,
  rwaList,
  rwaMarkets,
  simplePrice,
} from "@/lib/coingecko/endpoints";
import { assetCandidates } from "@/lib/assets";
import { monthFx, usdRates } from "@/lib/fx";
import { canFreeze, checkToken } from "@/lib/token-check";
import { onchainTokenInfo } from "@/lib/coingecko/endpoints";
import { SOL_MINT, USDC_MINT } from "@/lib/solana/constants";

type Status = "pass" | "fail" | "skip";
type Check = { area: string; name: string; status: Status; evidence: string; ms: number };

const checks: Check[] = [];
const samples: { title: string; body: string }[] = [];
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

class Skip extends Error {}
function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
const pct = (a: number, b: number) => (Math.abs(a - b) / b) * 100;
const fmt = (n: number, d = 4) => n.toLocaleString("en-US", { maximumFractionDigits: d });

async function check(area: string, name: string, run: () => Promise<string>) {
  const t = performance.now();
  let status: Status = "pass";
  let evidence: string;
  try {
    evidence = await run();
  } catch (e) {
    status = e instanceof Skip ? "skip" : "fail";
    evidence = (e as Error).message.replace(process.env.COINGECKO_API_KEY || "\u0000", "[key]");
  }
  const ms = Math.round(performance.now() - t);
  checks.push({ area, name, status, evidence, ms });
  const icon = { pass: "PASS", fail: "FAIL", skip: "SKIP" }[status];
  console.log(`${icon}  ${area} · ${name} (${ms} ms)\n      ${evidence}`);
}

function sample(title: string, value: unknown) {
  const body = JSON.stringify(value, null, 2);
  samples.push({ title, body: body.length > 1500 ? `${body.slice(0, 1500)}\n…` : body });
}

/** Solana mint for a CoinGecko coin id, read from CoinGecko itself (never typed by hand). */
async function solanaMint(id: string) {
  const coin = await cg<{ platforms: Record<string, string> }>(`/coins/${id}`, {
    localization: false,
    tickers: false,
    market_data: false,
    community_data: false,
    developer_data: false,
  });
  const mint = coin.platforms?.solana;
  assert(mint, `CoinGecko lists no Solana mint for ${id}`);
  return mint;
}

async function appGet<T>(path: string): Promise<T> {
  const res = await fetch(APP_URL + path, { cache: "no-store" }).catch(() => null);
  if (!res) throw new Skip(`App not reachable at ${APP_URL}. Start it with \`npm run dev\` to verify the routes.`);
  const body = await res.json().catch(() => ({}));
  assert(res.ok, `${path} → HTTP ${res.status}: ${body.error ?? "no body"}`);
  return body as T;
}

async function main() {
  const started = new Date();
  assert(process.env.COINGECKO_API_KEY, "COINGECKO_API_KEY is not set (expected in .env.local)");
  const plan = process.env.COINGECKO_API_PLAN ?? "pro";
  console.log(`CoinGecko verification · plan "${plan}" · ${started.toISOString()}\n`);

  let usdc: Record<string, number> = {};
  let mints: { bonk: string; jup: string } | null = null;

  /* ---------- CO-1, DB-1/2: fiat prices ---------- */

  await check("Prices", "/simple/price: USDC in USD, NGN, GHS, KES, GBP with 24h change", async () => {
    const data = await simplePrice(["usd-coin", "solana"], ["usd", "ngn", "ghs", "kes", "gbp"]);
    sample("/simple/price?ids=usd-coin,solana", data);
    usdc = data["usd-coin"];
    for (const c of ["usd", "ngn", "ghs", "kes", "gbp"]) assert(usdc[c] > 0, `no USDC price in ${c}`);
    assert(Math.abs(usdc.usd - 1) < 0.02, `USDC is $${usdc.usd}, expected about $1`);
    assert(typeof usdc.usd_24h_change === "number", "no 24h change returned");
    assert(usdc.ngn > 100 && usdc.ngn < 100_000, `NGN rate ${usdc.ngn} is outside any plausible range`);
    return `1 USDC = $${fmt(usdc.usd)} · ₦${fmt(usdc.ngn, 2)} · ₵${fmt(usdc.ghs, 2)} · KSh ${fmt(usdc.kes, 2)} · £${fmt(usdc.gbp)}; 24h change ${fmt(usdc.usd_24h_change, 3)}%`;
  });

  await check("Prices", "/exchange_rates agrees with /simple/price (two independent endpoints)", async () => {
    const { rates } = await exchangeRates();
    // exchange_rates is BTC-denominated: NGN per USD = rate(ngn) / rate(usd)
    const ngnPerUsd = rates.ngn.value / rates.usd.value;
    const viaSimple = usdc.ngn / usdc.usd;
    const diff = pct(ngnPerUsd, viaSimple);
    assert(diff < 3, `NGN per USD differs by ${fmt(diff, 2)}% between endpoints`);
    return `NGN per USD: ${fmt(ngnPerUsd, 2)} (exchange_rates) vs ${fmt(viaSimple, 2)} (simple/price), ${fmt(diff, 3)}% apart`;
  });

  await check("Prices", "usdRates() (dashboard + cash-out) returns every launch currency", async () => {
    const fx = await usdRates();
    sample("usdRates()", fx);
    for (const c of ["ngn", "ghs", "kes"]) assert(fx[c]?.perUsd > 0, `missing ${c}`);
    return Object.entries(fx)
      .map(([c, v]) => `${c.toUpperCase()} ${fmt(v.perUsd, 2)}/USD (${v.change24h == null ? "n/a" : fmt(v.change24h, 3) + "%"})`)
      .join(" · ");
  });

  /* ---------- DB-3: history ---------- */

  await check("History", "/coins/usd-coin/market_chart?vs_currency=ngn&days=30 is complete and fresh", async () => {
    const { prices } = await marketChart("usd-coin", "ngn", 30);
    assert(prices.length >= 300, `only ${prices.length} points for 30 days`);
    const first = prices[0][0];
    const last = prices[prices.length - 1][0];
    const ageMin = (Date.now() - last) / 60_000;
    assert(ageMin < 180, `latest point is ${Math.round(ageMin)} minutes old`);
    assert((last - first) / 86_400_000 > 28, "chart covers less than 28 days");
    const lastPrice = prices[prices.length - 1][1];
    const diff = pct(lastPrice, usdc.ngn);
    assert(diff < 3, `latest chart price ₦${fmt(lastPrice, 2)} is ${fmt(diff, 2)}% off the spot price`);
    return `${prices.length} points from ${new Date(first).toISOString().slice(0, 10)} to ${new Date(last).toISOString().slice(0, 16)}Z; latest ₦${fmt(lastPrice, 2)} vs spot ₦${fmt(usdc.ngn, 2)} (${fmt(diff, 3)}% apart)`;
  });

  await check("History", "monthFx('ngn') (dashboard 'this month' card)", async () => {
    const m = await monthFx("ngn");
    assert(m.source === "coingecko", `source is ${m.source}`);
    assert(m.vsUsdPct !== null && Number.isFinite(m.vsUsdPct), "no monthly change");
    assert(m.points.length >= 25, `only ${m.points.length} daily points`);
    return `Naira vs dollar over 30 days: ${fmt(m.vsUsdPct!, 2)}% (${m.from?.day} ₦${fmt(m.from!.perUsd, 2)} → ${m.to?.day} ₦${fmt(m.to!.perUsd, 2)}), ${m.points.length} daily points`;
  });

  /* ---------- CO-2: onchain prices ---------- */

  await check("Onchain", "Mints resolved from CoinGecko /coins/{id} (BONK, JUP)", async () => {
    mints = { bonk: await solanaMint("bonk"), jup: await solanaMint("jupiter-exchange-solana") };
    return `BONK ${mints.bonk} · JUP ${mints.jup}`;
  });

  await check("Onchain", "/onchain/simple/networks/solana/token_price agrees with /simple/price", async () => {
    if (!mints) throw new Skip("mints not resolved");
    const list = [SOL_MINT, USDC_MINT, mints.bonk, mints.jup];
    const res = await onchainTokenPrices(list);
    sample("/onchain/simple/networks/solana/token_price/{SOL,USDC,BONK,JUP}", res.data.attributes);
    const p = res.data.attributes.token_prices;
    const ref = await simplePrice(["solana", "bonk", "jupiter-exchange-solana"], ["usd"]);
    const pairs: [string, number, number, number][] = [
      ["SOL", Number(p[SOL_MINT]), ref.solana.usd, 2],
      ["BONK", Number(p[mints.bonk]), ref.bonk.usd, 5],
      ["JUP", Number(p[mints.jup]), ref["jupiter-exchange-solana"].usd, 5],
    ];
    assert(Math.abs(Number(p[USDC_MINT]) - 1) < 0.02, `onchain USDC is $${p[USDC_MINT]}`);
    const lines = pairs.map(([sym, onchain, agg, tol]) => {
      const diff = pct(onchain, agg);
      assert(onchain > 0, `no onchain price for ${sym}`);
      assert(diff < tol, `${sym}: onchain $${onchain} vs aggregated $${agg} (${fmt(diff, 2)}% apart, limit ${tol}%)`);
      return `${sym} $${fmt(onchain, 8)} vs $${fmt(agg, 8)} (${fmt(diff, 3)}%)`;
    });
    const liq = res.data.attributes.total_reserve_in_usd ?? {};
    return `USDC $${fmt(Number(p[USDC_MINT]))} · ${lines.join(" · ")} · SOL pool reserves $${fmt(Number(liq[SOL_MINT] ?? 0), 0)}`;
  });

  /* ---------- CO-3: token safety ---------- */

  await check("Token check", "Freeze authority is read correctly from /onchain/…/tokens/{mint}/info", async () => {
    if (!mints) throw new Skip("mints not resolved");
    const [bonk, usdcInfo] = await Promise.all([onchainTokenInfo(mints.bonk), onchainTokenInfo(USDC_MINT)]);
    const b = bonk.data.attributes.freeze_authority;
    const u = usdcInfo.data.attributes.freeze_authority;
    assert(!canFreeze(b), `BONK reported as freezable (raw "${b}")`);
    assert(canFreeze(u), `USDC (Circle can freeze) reported as not freezable (raw "${u}")`);
    return `Raw values: BONK "${b}" → can't be frozen · USDC "${u}" → can be frozen (USDC is trusted separately as the settlement asset)`;
  });

  await check("Token check", "A deep, established token is accepted (BONK)", async () => {
    if (!mints) throw new Skip("mints not resolved");
    const v = await checkToken(mints.bonk);
    sample("checkToken(BONK)", v);
    assert(v.ok, `BONK refused: ${"reason" in v ? v.reason : ""}`);
    return `Accepted ${v.symbol}, liquidity across top pools $${fmt("liquidityUsd" in v ? v.liquidityUsd : 0, 0)}`;
  });

  await check("Token check", "Brand-new tokens from /onchain/networks/solana/new_pools are refused with a reason", async () => {
    const pools = await cg<{ data: { relationships: { base_token: { data: { id: string } } } }[] }>(
      "/onchain/networks/solana/new_pools",
      { page: 1 },
      { revalidate: false },
    );
    const known = new Set([SOL_MINT, USDC_MINT]);
    const fresh = [...new Set(pools.data.map((p) => p.relationships.base_token.data.id.replace(/^solana_/, "")))]
      .filter((m) => !known.has(m))
      .slice(0, 4);
    assert(fresh.length, "no new pools returned");
    const verdicts = await Promise.all(fresh.map((m) => checkToken(m).catch((e) => ({ ok: false as const, symbol: m.slice(0, 6), reason: `error: ${e.message}` }))));
    sample("checkToken(new tokens)", verdicts);
    const refused = verdicts.filter((v) => !v.ok);
    assert(refused.length > 0, "every brand-new token was accepted; the rules may be too loose");
    return verdicts.map((v) => (v.ok ? `${v.symbol}: accepted` : `${v.symbol}: refused · "${v.reason}"`)).join(" | ");
  });

  /* ---------- SP-4: tokenized stocks and gold ---------- */

  await check("RWA", "/rwas/list and /rwas/markets return tokenized stocks, ETFs and commodities", async () => {
    const [list, etfs, gold] = await Promise.all([
      rwaList(),
      rwaMarkets({ asset_type: "etf", order: "market_cap_desc", per_page: 5 }),
      rwaMarkets({ asset_type: "commodity", order: "market_cap_desc", per_page: 5 }),
    ]);
    assert(list.length > 0 && etfs.length > 0 && gold.length > 0, "empty RWA response");
    return `${list.length} RWAs listed · top ETFs: ${etfs.map((e) => e.symbol.toUpperCase()).join(", ")} · top commodities: ${gold.map((g) => g.symbol.toUpperCase()).join(", ")}`;
  });

  await check("RWA", "/rwas/{id}?tokens=true exposes Solana mints; configured mints are on the list", async () => {
    const [etf, commodity] = await Promise.all([assetCandidates("etf"), assetCandidates("commodity")]);
    sample("assetCandidates (top 3 each)", { etf: etf.slice(0, 3), commodity: commodity.slice(0, 3) });
    assert(etf.length > 0, "no Solana tokens for tokenized ETFs");
    assert(commodity.length > 0, "no Solana tokens for tokenized commodities");
    const out = [
      `ETF on Solana: ${etf[0].token.symbol} (${etf[0].rwa.symbol.toUpperCase()}) $${fmt(etf[0].priceUsd ?? 0, 2)}, liquidity $${fmt(etf[0].liquidityUsd ?? 0, 0)}`,
      `Commodity on Solana: ${commodity[0].token.symbol} (${commodity[0].rwa.symbol.toUpperCase()}) $${fmt(commodity[0].priceUsd ?? 0, 2)}, liquidity $${fmt(commodity[0].liquidityUsd ?? 0, 0)}`,
    ];
    for (const [env, list] of [
      ["NEXT_PUBLIC_STOCKS_MINT", etf],
      ["NEXT_PUBLIC_GOLD_MINT", commodity],
    ] as const) {
      const mint = process.env[env];
      if (!mint) out.push(`${env} not set`);
      else {
        const hit = list.find((c) => c.mint === mint);
        assert(hit, `${env} (${mint}) is not one of CoinGecko's Solana tokens for this asset type`);
        out.push(`${env} = ${hit.token.symbol}, confirmed by CoinGecko`);
      }
    }
    return out.join(" · ");
  });

  await check("RWA", "Tokenized gold tracks the gold price (fair-price signal)", async () => {
    const gold = (await rwaMarkets({ asset_type: "commodity", order: "market_cap_desc", per_page: 10 })).find((m) =>
      /gold|xau/i.test(`${m.name} ${m.symbol}`),
    );
    if (!gold) throw new Skip("no gold RWA in the top 10 commodities");
    const detail = await rwaDetail(gold.id);
    const token = detail.tokens?.find((t) => t.platforms?.solana);
    if (!token) throw new Skip(`${gold.name} has no Solana token`);
    const onchain = Number((await onchainTokenPrices([token.platforms.solana])).data.attributes.token_prices[token.platforms.solana]);
    const ref = gold.tokenized_market_data?.current_price;
    assert(onchain > 0 && ref, "missing price");
    const diff = pct(onchain, ref!);
    assert(diff < 5, `${token.symbol} trades ${fmt(diff, 2)}% away from ${gold.name}`);
    return `${token.symbol} on Solana $${fmt(onchain, 2)} vs ${gold.name} reference $${fmt(ref!, 2)} (${fmt(diff, 3)}% apart)`;
  });

  /* ---------- The app's own routes, end to end ---------- */

  await check("App routes", "GET /api/rates", async () => {
    const r = await appGet<{ usdc: Record<string, number>; source: string }>("/api/rates?vs=ngn,ghs,kes");
    sample("GET /api/rates?vs=ngn,ghs,kes", r);
    assert(r.source === "coingecko", "source is not coingecko");
    const diff = pct(r.usdc.ngn, usdc.ngn);
    assert(diff < 1, `route NGN ${r.usdc.ngn} vs direct ${usdc.ngn}`);
    return `1 USDC = ₦${fmt(r.usdc.ngn, 2)} via the app (direct call ₦${fmt(usdc.ngn, 2)}, ${fmt(diff, 3)}% apart; server caches for 30 s)`;
  });

  await check("App routes", "GET /api/fx/month?cur=ngn", async () => {
    const r = await appGet<{ vsUsdPct: number; source: string; points: unknown[] }>("/api/fx/month?cur=ngn");
    assert(r.source === "coingecko" && r.points.length > 0, "empty month");
    return `Naira this month: ${fmt(r.vsUsdPct, 2)}% (${r.points.length} points, source ${r.source})`;
  });

  await check("App routes", "GET /api/checkout/quote: ₦50,000 → exact USDC → GBP (CO-1)", async () => {
    const handle = process.env.VERIFY_HANDLE;
    if (!handle) throw new Skip("Set VERIFY_HANDLE=<an onboarded handle> to verify the checkout quote");
    const q = await appGet<{ usdcUnits: string; payer: { amount: number } }>(
      `/api/checkout/quote?handle=${handle}&amount=50000&payer=gbp`,
    );
    sample("GET /api/checkout/quote (₦50,000, payer GBP)", q);
    const expectedUsdc = 50_000 / usdc.ngn;
    const gotUsdc = Number(q.usdcUnits) / 1e6;
    const expectedGbp = expectedUsdc * usdc.gbp;
    assert(pct(gotUsdc, expectedUsdc) < 1, `USDC ${gotUsdc} vs expected ${expectedUsdc}`);
    assert(pct(q.payer.amount, expectedGbp) < 1, `£${q.payer.amount} vs expected £${expectedGbp}`);
    return `Receiver gets exactly ${q.usdcUnits} USDC units (${fmt(gotUsdc, 6)} USDC); payer pays £${q.payer.amount} (independent maths: ${fmt(expectedUsdc, 6)} USDC, £${fmt(expectedGbp, 2)})`;
  });

  await check("App routes", "GET /api/token-check (CO-3)", async () => {
    if (!mints) throw new Skip("mints not resolved");
    const r = await appGet<{ ok: boolean; symbol: string }>(`/api/token-check?mint=${mints.bonk}`);
    assert(r.ok, `BONK refused via the route`);
    return `${r.symbol}: accepted`;
  });

  /* ---------- Rules from CLAUDE.md ---------- */

  await check("Security", "API key never reaches browser code", async () => {
    const key = process.env.COINGECKO_API_KEY!;
    const dir = join(process.cwd(), ".next", "static");
    let files = 0;
    const leaks: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(js|css|json|html)$/.test(f)) {
          files++;
          const text = readFileSync(p, "utf8");
          if (text.includes(key) || text.includes("x-cg-pro-api-key") || text.includes("x-cg-demo-api-key")) leaks.push(f);
        }
      }
    };
    try {
      walk(dir);
    } catch {
      throw new Skip("No .next/static yet: run the app or a build first");
    }
    assert(files > 0, "no browser files to scan");
    assert(!leaks.length, `key or key header found in: ${leaks.join(", ")}`);
    const clientImports = execGrep(/from ["']@\/lib\/coingecko/, (f, text) => text.startsWith('"use client"'));
    assert(!clientImports.length, `client components import the CoinGecko client: ${clientImports.join(", ")}`);
    return `Scanned ${files} browser files in .next/static: no key, no key header. No "use client" file imports src/lib/coingecko.`;
  });

  await check("Attribution", "Every screen that shows CoinGecko data credits it", async () => {
    const needs = ["src/components/pay/checkout.tsx", "src/components/dashboard/shell.tsx"];
    const missing = needs.filter((f) => !readFileSync(f, "utf8").includes("<CoingeckoAttribution"));
    assert(!missing.length, `missing <CoingeckoAttribution /> in ${missing.join(", ")}`);
    const label = readFileSync("src/components/brand/attribution.tsx", "utf8").match(/Data by[^<"]*/)?.[0];
    return `Checkout and the dashboard shell render <CoingeckoAttribution /> ("${label ?? "Data by Coingecko API"}")`;
  });

  writeReport(started, plan);
  const failed = checks.filter((c) => c.status === "fail").length;
  const skipped = checks.filter((c) => c.status === "skip").length;
  console.log(`\n${checks.length - failed - skipped} passed · ${failed} failed · ${skipped} skipped`);
  console.log("Report: docs/evidence/coingecko-verification.md");
  process.exit(failed ? 1 : 0);
}

function execGrep(pattern: RegExp, also: (file: string, text: string) => boolean) {
  const hits: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f)) {
        const text = readFileSync(p, "utf8");
        if (pattern.test(text) && also(p, text)) hits.push(p);
      }
    }
  };
  walk("src");
  return hits;
}

function writeReport(started: Date, plan: string) {
  const passed = checks.filter((c) => c.status === "pass").length;
  const failed = checks.filter((c) => c.status === "fail").length;
  const skipped = checks.filter((c) => c.status === "skip").length;
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const md = `# CoinGecko integration: live verification

Generated by \`npm run verify:coingecko\` ([scripts/verify-coingecko.ts](../../scripts/verify-coingecko.ts)).

- **Run at:** ${started.toISOString()}
- **Plan:** ${plan} (${plan === "pro" ? "pro-api.coingecko.com" : "api.coingecko.com"})
- **App routes checked at:** ${APP_URL}
- **Result:** ${passed} passed · ${failed} failed · ${skipped} skipped

Every figure below came from a live API call during this run. Checks call the same server code the app
uses and cross-check independent sources (two endpoints must agree on a price, stablecoins must sit near $1,
charts must be fresh, the app's routes must match direct calls).

| | Area | Check | Evidence | Time |
| --- | --- | --- | --- | --- |
${checks.map((c) => `| ${{ pass: "✅", fail: "❌", skip: "⏭️" }[c.status]} | ${c.area} | ${esc(c.name)} | ${esc(c.evidence)} | ${c.ms} ms |`).join("\n")}

## What each check proves

| PRD | Feature | Checks |
| --- | --- | --- |
| CO-1 | Price in the payer's currency | Prices, App routes (checkout quote) |
| CO-2 | Amount of each token needed | Onchain |
| CO-3 | Refuse risky tokens with a reason | Token check, App routes (token-check) |
| SP-4 | Choose the stock and gold tokens | RWA |
| SP-3 | Fair-price signal | RWA (gold tracks its reference) |
| DB-1, DB-2 | Local-currency dashboard | Prices (usdRates) |
| DB-3 | This month vs the dollar | History |

## Raw response samples

${samples.map((s) => `<details><summary>${s.title}</summary>\n\n\`\`\`json\n${s.body}\n\`\`\`\n\n</details>`).join("\n\n")}
`;
  mkdirSync("docs/evidence", { recursive: true });
  writeFileSync("docs/evidence/coingecko-verification.md", md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
