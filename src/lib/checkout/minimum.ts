/**
 * The smallest payment Oware accepts, in US dollars. Defaults to $0.05: the
 * network fee (about $0.001) stays near 2% of the payment. Override with
 * MIN_PAYMENT_USD.
 */
const configured = Number(process.env.MIN_PAYMENT_USD);
export const MIN_PAYMENT_USD = Number.isFinite(configured) && configured > 0 ? configured : 0.05;

/** The same minimum in USDC base units (6 decimals). */
export const MIN_PAYMENT_UNITS = BigInt(Math.max(1, Math.round(MIN_PAYMENT_USD * 1e6)));
