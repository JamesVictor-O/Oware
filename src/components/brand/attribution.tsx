/**
 * Hackathon rule: show "Data by Coingecko API" wherever CoinGecko data appears.
 * Follow https://brand.coingecko.com/resources/attribution-guide for the final logo lock-up.
 */
export function CoingeckoAttribution({
  className = "",
  tone = "muted",
}: {
  className?: string;
  tone?: "muted" | "light";
}) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className={`text-xs transition-opacity hover:opacity-100 ${
        tone === "light"
          ? "text-muted-light opacity-80"
          : "text-muted opacity-90"
      } ${className}`}
    >
      Data by Coingecko API
    </a>
  );
}
