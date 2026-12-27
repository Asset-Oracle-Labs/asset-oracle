/** A data provider's display name from its source ID (what the bot publishes as a market's evidence source). */
const PROVIDER_NAMES: Record<string, string> = {
  "coingecko": "CoinGecko",
  "coinmarketcap": "CoinMarketCap",
  "coinmarketcap-rwa": "CoinMarketCap",
  "defillama": "DeFiLlama",
  "dexscreener": "DexScreener",
  "rwapipe": "RWA Pipe",
  // African stocks (27 Dec 2026): NGX indices, and other African exchanges.
  "ngnmarket": "NGN Market",
  "mansa": "Mansa Markets",
  "assetclaw": "AssetClaw Markets",
  "bls": "US Bureau of Labor Statistics",
  "exchangerate": "ExchangeRate-API",
  "fred": "Federal Reserve Economic Data",
  "world-bank": "World Bank",
  "football-data": "football-data.org",
  "api-football": "API-Football",
  "api-nba": "API-NBA",
  "sportmonks": "Sportmonks",
  "assetchain": "Asset Chain",
  "gdelt": "GDELT News",
  "open-meteo": "Open-Meteo",
  "usgs": "USGS earthquake catalogue",
  "nasa-firms": "NASA FIRMS",
  "wikipedia": "Wikipedia page views",
  "api-american-football": "API-Sports American Football",
  "livetennisapi": "Live Tennis API",
  "cricketdata": "CricketData.org",
  "api-mma": "API-Sports MMA",
  "api-rugby": "API-Sports Rugby",
  "jolpica-f1": "Jolpica F1",
};

export function providerName(sourceId: string): string {
  const value = sourceId.trim();
  if (!value) return "its data provider";
  const known = PROVIDER_NAMES[value.toLowerCase()];
  if (known) return known;
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value.replaceAll("-", " ").replaceAll("_", " ");
  }
}
