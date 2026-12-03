/** Sub-tabs under a category: Sports splits by game, Digital Assets by kind of token. Pure helpers, easy to test. */

export type SubTab = { key: string; label: string };

export const SPORT_TABS: SubTab[] = [
  { key: "football", label: "Football" },
  { key: "basketball", label: "Basketball" },
  { key: "american-football", label: "NFL" },
  { key: "tennis", label: "Tennis" },
];

export const DIGITAL_ASSET_TABS: SubTab[] = [
  { key: "major", label: "Major Coins" },
  { key: "stablecoin", label: "Stablecoins" },
  { key: "regional", label: "Regional Tokens" },
];

export const REGIONAL_TABS: SubTab[] = [
  { key: "central-banks", label: "Central Banks" },
  { key: "inflation", label: "Inflation" },
  { key: "figures", label: "Reserves, Stocks & Fuel" },
  { key: "weather", label: "Weather" },
  { key: "community", label: "Community" },
];

export const ECONOMICS_TABS: SubTab[] = [
  { key: "african-fx", label: "African Currencies" },
  { key: "global-fx", label: "Global Currencies" },
  { key: "global-data", label: "US and Global Data" },
];

type Groupable = {
  question: string;
  description?: string | null;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: { coinId?: string | null; base?: string | null; quote?: string | null } | null } | null;
};

const AFRICAN_CURRENCIES = new Set(["NGN", "GHS", "KES", "ZAR", "EGP", "XOF", "XAF", "MAD", "UGX", "TZS", "ZMW", "ETB", "RWF"]);

/** A Regional market's group: weather, central banks, inflation, other official figures, or a creator's own market. */
export function regionalGroupOf(market: Groupable): "central-banks" | "inflation" | "figures" | "weather" | "community" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  if (source === "open-meteo") return "weather";
  const words = text(market);
  if (/\b(mpc|monetary policy|repo rate|central bank rate|policy rate|cbn cut|cbn hold|sarb|bank of ghana)\b/.test(words)) return "central-banks";
  if (/\binflation\b/.test(words)) return "inflation";
  if (/\b(reserves|all-share|ngx|petrol|fuel|gdp)\b/.test(words)) return "figures";
  return "community";
}

/** An Economics market's group: African exchange rates, other exchange rates, or US and global data. */
export function economicsGroupOf(market: Groupable): "african-fx" | "global-fx" | "global-data" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  if (source !== "exchangerate") return "global-data";
  const base = (market.resolutionRule?.query?.base ?? "").toUpperCase();
  const quote = (market.resolutionRule?.query?.quote ?? "").toUpperCase();
  return AFRICAN_CURRENCIES.has(base) || AFRICAN_CURRENCIES.has(quote) ? "african-fx" : "global-fx";
}

/** CoinGecko ids of the stablecoins we cover, so a naira or rand coin is found by id and not only by its wording. */
const STABLECOIN_IDS = new Set([
  "tether", "usd-coin", "dai", "ethena-usde", "compliant-naira", "zarp-stablecoin", "celo-kenyan-shilling", "cghs",
]);

/** CoinGecko ids of the regional tokens we cover; they are priced by CoinGecko but belong under Regional Tokens. */
const REGIONAL_COIN_IDS = new Set([
  "phoenix-token-2", "wiki-cat", "ocicat-token", "water-rabbit", "giant-token", "crepe-2", "tartswap", "xend-finance",
]);

const text = (market: Groupable) => `${market.question} ${market.description ?? ""}`.toLowerCase();

/** The game a sports market belongs to. A stored sport wins; older markets fall back to their wording. */
export function sportOf(market: Groupable): "football" | "basketball" | "tennis" | "american-football" {
  if (market.sport === "football" || market.sport === "basketball" || market.sport === "tennis" || market.sport === "american-football") return market.sport;
  const words = text(market);
  if (/\b(nfl|american football|gridiron)\b/.test(words)) return "american-football";
  if (/\b(nba|basketball|court|three[- ]pointer|dunk)\b/.test(words)) return "basketball";
  if (/\b(tennis|wimbledon|atp|wta|grand slam|set point)\b/.test(words)) return "tennis";
  return "football";
}

/** The kind of digital asset: regional tokens come from Asset Chain or the regional CoinGecko list, stablecoins by id or wording. */
export function digitalAssetGroupOf(market: Groupable): "major" | "stablecoin" | "regional" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  if (source === "dexscreener" || source === "assetchain" || source === "assetclaw") return "regional";
  const coinId = (market.resolutionRule?.query?.coinId ?? "").trim().toLowerCase();
  if (REGIONAL_COIN_IDS.has(coinId)) return "regional";
  if (STABLECOIN_IDS.has(coinId)) return "stablecoin";
  if (/\b(stablecoins?|usdt|usdc|dai|tether|pegged?|depeg)\b/.test(text(market))) return "stablecoin";
  return "major";
}

/** The sub-tabs for a category, or none when the category has no sub-tabs. */
export function subTabsFor(category: string): SubTab[] {
  if (category === "Sports") return SPORT_TABS;
  if (category === "Digital Assets") return DIGITAL_ASSET_TABS;
  if (category === "Regional") return REGIONAL_TABS;
  if (category === "Economics") return ECONOMICS_TABS;
  return [];
}

export function subTabKeyOf(category: string, market: Groupable): string {
  if (category === "Sports") return sportOf(market);
  if (category === "Digital Assets") return digitalAssetGroupOf(market);
  if (category === "Regional") return regionalGroupOf(market);
  if (category === "Economics") return economicsGroupOf(market);
  return "";
}
