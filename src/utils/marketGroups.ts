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

type Groupable = {
  question: string;
  description?: string | null;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: { coinId?: string | null } | null } | null;
};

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
  return [];
}

export function subTabKeyOf(category: string, market: Groupable): string {
  if (category === "Sports") return sportOf(market);
  if (category === "Digital Assets") return digitalAssetGroupOf(market);
  return "";
}
