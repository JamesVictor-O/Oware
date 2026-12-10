import "server-only";

/**
 * The real stock price for the fair-price rule (PRD SP-3), from Pyth Pro.
 * CoinGecko shows the token's own market; Pyth gives the price of the actual share.
 *
 * Docs: https://docs.pyth.network/pro/api/rest (GET /{channel}/price, Bearer API key).
 * A free key comes with a Pyth Terminal account at https://app.pyth.com.
 * Feed IDs come from https://pyth.dourolabs.app/v1/symbols (SPY: Equity.US.SPY/USD = 1398).
 */
const PYTH_API = "https://pyth.dourolabs.app/v1";
const CHANNEL = "fixed_rate@200ms";

export type StockReference = {
  price: number;
  /** The source's market session, e.g. "regular"; null if not reported */
  session: string | null;
  at: Date | null;
  source: "Pyth" | "Finnhub";
};

/** The real share price couldn't be read from a source. */
export class PriceUnavailable extends Error {}

/** Pyth timestamps may be seconds, milliseconds or microseconds; normalise by size. */
function toDate(t: unknown): Date | null {
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n > 1e15) return new Date(n / 1000); // µs
  if (n > 1e12) return new Date(n); // ms
  return new Date(n * 1000); // s
}

/** Latest real price of the share behind the stocks token, from Pyth. Throws PriceUnavailable if it can't be read. */
export async function pythReference(): Promise<StockReference> {
  const key = process.env.PYTH_API_KEY;
  const feed = process.env.PYTH_STOCKS_FEED_ID;
  if (!key || !feed) throw new PriceUnavailable("Pyth isn't set up (PYTH_API_KEY, PYTH_STOCKS_FEED_ID).");

  const url = new URL(`${PYTH_API}/${CHANNEL}/price`);
  url.search = new URLSearchParams({ ids: feed, timestamp: String(Date.now() * 1000) }).toString();
  const res = await fetch(url, { headers: { authorization: `Bearer ${key}` }, cache: "no-store" });
  if (!res.ok) throw new PriceUnavailable(`Pyth ${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);

  const body = (await res.json()) as unknown;
  // The envelope isn't documented: accept a bare object, an array, or { data: [...] }
  const list = Array.isArray(body) ? body : Array.isArray((body as { data?: unknown })?.data) ? (body as { data: unknown[] }).data : [body];
  const row = (list as Record<string, unknown>[]).find((r) => String(r?.price_feed_id ?? feed) === feed);
  if (!row || row.price == null) throw new PriceUnavailable("Pyth returned no price for the stock feed.");

  const exponent = Number(row.exponent);
  const raw = Number(row.price);
  if (!Number.isFinite(raw) || !Number.isFinite(exponent)) throw new PriceUnavailable("Pyth price wasn't a number.");
  const price = raw * 10 ** exponent;
  if (!(price > 0)) throw new PriceUnavailable("Pyth price wasn't positive.");

  return {
    price,
    session: typeof row.market_session === "string" ? row.market_session : null,
    at: toDate(row.publish_time ?? row.feed_update_timestamp),
    source: "Pyth",
  };
}
