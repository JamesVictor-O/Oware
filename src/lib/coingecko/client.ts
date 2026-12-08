import "server-only";

/**
 * Thin CoinGecko REST client. Server only: the API key must never reach the browser.
 *
 * COINGECKO_API_KEY   your key (hackathon Analyst key = pro)
 * COINGECKO_API_PLAN  "pro" (default) or "demo"
 *
 * Docs: https://docs.coingecko.com/reference/endpoint-overview
 * The official SDK (@coingecko/coingecko-typescript) is a drop-in alternative.
 */

const plan = (process.env.COINGECKO_API_PLAN ?? "pro") as "pro" | "demo";

const BASE_URL =
  plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
const KEY_HEADER = plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";

export const SOLANA_NETWORK = "solana";

export class CoingeckoError extends Error {
  constructor(
    public status: number,
    public path: string,
    message: string,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | undefined>;

export async function cg<T>(
  path: string,
  query: Query = {},
  { revalidate = 30 }: { revalidate?: number | false } = {},
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoingeckoError(500, path, "COINGECKO_API_KEY is not set. Copy .env.example to .env.local.");

  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));

  const res = await fetch(url, {
    headers: { accept: "application/json", [KEY_HEADER]: key },
    // Cache briefly on the server: prices stay fresh without burning rate limits
    next: revalidate === false ? undefined : { revalidate },
    cache: revalidate === false ? "no-store" : undefined,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new CoingeckoError(res.status, path, `CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}
