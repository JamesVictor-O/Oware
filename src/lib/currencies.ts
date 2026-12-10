/**
 * Receiver home currencies. Support levels come from CoinGecko's docs:
 * - "full": every endpoint, including historical charts
 * - "spot": /simple/price, /simple/token_price and /exchange_rates only;
 *           Oware stores its own daily snapshots to draw charts
 * - "usd":  not supported by CoinGecko; amounts are shown in USD
 */
export type Support = "full" | "spot" | "usd";

export type HomeCurrency = {
  code: string; // lowercase CoinGecko vs_currency code
  symbol: string;
  name: string;
  country: string;
  support: Support;
  launch: boolean; // shown in the dashboard switch at launch
};

export const HOME_CURRENCIES: HomeCurrency[] = [
  { code: "ngn", symbol: "₦", name: "Naira", country: "Nigeria", support: "full", launch: true },
  { code: "ghs", symbol: "₵", name: "Cedi", country: "Ghana", support: "spot", launch: true },
  { code: "kes", symbol: "KSh ", name: "Shilling", country: "Kenya", support: "spot", launch: true },
  { code: "zar", symbol: "R ", name: "Rand", country: "South Africa", support: "full", launch: false },
  { code: "xof", symbol: "CFA ", name: "CFA franc (West)", country: "Senegal, Côte d'Ivoire", support: "spot", launch: false },
  { code: "xaf", symbol: "FCFA ", name: "CFA franc (Central)", country: "Cameroon", support: "spot", launch: false },
];

export const LAUNCH_CURRENCIES = HOME_CURRENCIES.filter((c) => c.launch);

export function getCurrency(code: string) {
  return HOME_CURRENCIES.find((c) => c.code === code.toLowerCase());
}

/** Formats a local-currency amount: ₦4,812,500 */
export function formatMoney(amount: number, code: string, { decimals = 0 } = {}) {
  const c = getCurrency(code);
  const n = amount.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return c ? `${c.symbol}${n}` : `${code.toUpperCase()} ${n}`;
}

/** Payer currency guess from the browser locale, e.g. en-GB → gbp */
export function payerCurrencyFromLocale(locale: string): string {
  const region = locale.split("-")[1]?.toUpperCase();
  const map: Record<string, string> = {
    GB: "gbp", US: "usd", CA: "cad", AU: "aud", DE: "eur", FR: "eur", NL: "eur", IE: "eur", ES: "eur", IT: "eur",
    MY: "myr", AE: "aed", SG: "sgd", IN: "inr", NG: "ngn", GH: "ghs", KE: "kes", ZA: "zar",
  };
  return (region && map[region]) || "usd";
}

/** Formats a payer-currency amount, which may be any CoinGecko currency: £24.10, $30.00, AED 110.00 */
export function formatPayerMoney(amount: number, code: string) {
  const home = getCurrency(code);
  if (home) return formatMoney(amount, code, { decimals: amount < 1000 ? 2 : 0 });
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: code.toUpperCase() }).format(amount);
  } catch {
    return `${code.toUpperCase()} ${amount.toFixed(2)}`;
  }
}

/** Currencies a payer can pick at checkout (any CoinGecko vs_currency works; these are the common ones). */
export const PAYER_CURRENCIES = ["usd", "gbp", "eur", "cad", "aud", "aed", "sgd", "myr", "inr", "zar", "ngn", "ghs", "kes"];
