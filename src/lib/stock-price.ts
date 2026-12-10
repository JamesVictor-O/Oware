import "server-only";
import { PriceUnavailable, pythReference, type StockReference } from "@/lib/pyth";

/**
 * The real share price behind the stocks token, for the fair-price rule (PRD SP-3).
 * CoinGecko gives the token's own market; this gives the actual share's.
 * Sources, first that works: Finnhub (free key, finnhub.io), then Pyth Pro.
 */

const FINNHUB_API = "https://finnhub.io/api/v1";

/** Finnhub: GET /quote (c = current price, t = unix seconds) and /stock/market-status (holidays included). */
async function finnhubReference(): Promise<StockReference> {
  const key = process.env.FINNHUB_API_KEY;
  const symbol = process.env.STOCKS_REFERENCE_SYMBOL;
  if (!key || !symbol) throw new PriceUnavailable("Finnhub isn't set up (FINNHUB_API_KEY, STOCKS_REFERENCE_SYMBOL).");

  const headers = { "X-Finnhub-Token": key };
  const [quoteRes, statusRes] = await Promise.all([
    fetch(`${FINNHUB_API}/quote?symbol=${encodeURIComponent(symbol)}`, { headers, cache: "no-store" }),
    fetch(`${FINNHUB_API}/stock/market-status?exchange=US`, { headers, cache: "no-store" }),
  ]);
  if (!quoteRes.ok) throw new PriceUnavailable(`Finnhub quote ${quoteRes.status}`);
  const quote = (await quoteRes.json()) as { c?: number; t?: number };
  // Finnhub answers an unknown symbol with zeros rather than an error
  if (!quote.c || !(quote.c > 0)) throw new PriceUnavailable(`Finnhub has no price for ${symbol}.`);

  let session: string | null = null;
  if (statusRes.ok) {
    const status = (await statusRes.json()) as { isOpen?: boolean; session?: string | null; holiday?: string | null };
    session = status.isOpen ? (status.session ?? "regular") : (status.session ?? "closed");
  }
  return { price: quote.c, session, at: quote.t ? new Date(quote.t * 1000) : null, source: "Finnhub" };
}

export async function stockReference(): Promise<StockReference> {
  const errors: string[] = [];
  for (const source of [finnhubReference, pythReference]) {
    try {
      return await source();
    } catch (e) {
      if (!(e instanceof PriceUnavailable)) throw e;
      errors.push(e.message);
    }
  }
  throw new PriceUnavailable(errors.join(" · "));
}
