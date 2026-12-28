/** Sub-tabs under a category: Sports splits by game, Digital Assets by kind of token. Pure helpers, easy to test. */

/** `unavailable`: a tab built ahead of a paid data source (Milestone 3); it shows "Not available yet" until switched on. */
export type SubTab = { key: string; label: string; unavailable?: string; mainnetOnly?: boolean };

/**
 * The Markets page's Sports sub-tabs. Football (soccer), basketball, NFL, hockey, UFC and tennis moved to Home's Sports
 * tabs (owner, 22 Dec 2026), so only the sports Home doesn't cover stay here.
 */
export const SPORT_TABS: SubTab[] = [
  // Added 16 Dec 2026 (owner): the sports with the biggest audiences after football and basketball.
  { key: "cricket", label: "Cricket" },
  { key: "rugby", label: "Rugby" },
  { key: "formula-1", label: "Formula 1" },
];

/** The games whose markets show only on Home's Sports tabs, not on the Markets page (owner, 22 Dec 2026). */
export const HOME_SPORTS: readonly SportKey[] = ["football", "basketball", "american-football", "hockey", "mma", "tennis"];

/** A Sports market whose game lives on Home's Sports tabs. */
export function isHomeSportsMarket(market: Groupable & { category?: string }): boolean {
  return market.category === "Sports" && HOME_SPORTS.includes(sportOf(market));
}

export const DIGITAL_ASSET_TABS: SubTab[] = [
  { key: "major", label: "Major Coins" },
  { key: "stablecoin", label: "Stablecoins" },
  { key: "regional", label: "Regional Tokens" },
];

export const REGIONAL_TABS: SubTab[] = [
  { key: "weather", label: "Weather" },
  { key: "environment", label: "Air, Sea & Rivers" },
  { key: "earth", label: "Earthquakes & Fires" },
  { key: "culture", label: "Wikipedia" },
  // AfriFlux stablecoin apps (8 Dec 2026). Shown on testnet too since 14 Dec 2026, when testnet started opening them.
  { key: "apps", label: "Stablecoin Apps" },
  { key: "fuel", label: "Fuel Prices", unavailable: "Fuel price markets arrive when the fuel price data plan is added." },
  { key: "community", label: "Community" },
];

export const ECONOMICS_TABS: SubTab[] = [
  { key: "african-fx", label: "African Currencies" },
  { key: "global-fx", label: "Global Currencies" },
  { key: "global-data", label: "US and Global Data" },
  { key: "ngx", label: "Nigerian Stocks", unavailable: "Nigerian Exchange (NGX) share markets arrive when the NGX data plan is added." },
];

type Groupable = {
  question: string;
  description?: string | null;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: { coinId?: string | null; base?: string | null; quote?: string | null } | null } | null;
};

const AFRICAN_CURRENCIES = new Set(["NGN", "GHS", "KES", "ZAR", "EGP", "XOF", "XAF", "MAD", "UGX", "TZS", "ZMW", "ETB", "RWF"]);

/** A Regional market's group (Milestone 3): weather, air/sea/rivers, earthquakes and fires, Wikipedia, or a creator's own market. */
export function regionalGroupOf(market: Groupable): "weather" | "environment" | "earth" | "culture" | "apps" | "fuel" | "community" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  const kind = String((market.resolutionRule?.query as { kind?: unknown } | null | undefined)?.kind ?? "");
  if (source === "open-meteo") return ["pm2_5", "wave_height", "river_discharge"].includes(kind) ? "environment" : "weather";
  if (source === "usgs" || source === "nasa-firms") return "earth";
  if (source === "wikipedia" || cultureTabOf(market) !== null) return "culture";
  if (source === "afriflux") return "apps";
  if (/\b(petrol|diesel|fuel|kerosene)\b/.test(text(market))) return "fuel";
  return "community";
}

/**
 * Culture is African culture (owner, 28 Dec 2026), in five tabs: Music, Awards, Nollywood & TV, Reality TV and
 * Football stars. A market names its tab in query.cultureTab; Wikipedia markets made before that field existed fall
 * back on their page. The Bitcoin and Real Madrid v Barcelona page markets belong to no tab, so they wait on Discover's
 * Older markets until they settle.
 */
export const CULTURE_TABS = ["music", "awards", "screen", "reality", "football"] as const;
export type CultureTab = typeof CULTURE_TABS[number];
const OLD_FOOTBALL_PAGES = new Set(["Victor_Osimhen", "Mohamed_Salah", "Africa_Cup_of_Nations"]);
const OLD_NOT_AFRICAN_PAGES = new Set(["Bitcoin", "Real_Madrid_CF", "FC_Barcelona"]);

export function cultureTabOf(market: Groupable): CultureTab | null {
  const query = (market.resolutionRule?.query ?? {}) as { cultureTab?: unknown; article?: unknown; versusArticle?: unknown };
  const tab = String(query.cultureTab ?? "");
  if ((CULTURE_TABS as readonly string[]).includes(tab)) return tab as CultureTab;
  if ((market.resolutionRule?.sourceId ?? "").trim().toLowerCase() !== "wikipedia") return null;
  const pages = [query.article, query.versusArticle].map((page) => String(page ?? "")).filter(Boolean);
  if (pages.some((page) => OLD_NOT_AFRICAN_PAGES.has(page))) return null;
  return pages.some((page) => OLD_FOOTBALL_PAGES.has(page)) ? "football" : "music";
}

/** An Economics market's group: African exchange rates, other exchange rates, or US and global data. */
export function economicsGroupOf(market: Groupable): "african-fx" | "global-fx" | "global-data" | "ngx" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  if (source === "ngx") return "ngx";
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
export type SportKey = "football" | "basketball" | "tennis" | "american-football" | "hockey" | "cricket" | "mma" | "rugby" | "formula-1";
const SPORT_KEYS: readonly SportKey[] = ["football", "basketball", "tennis", "american-football", "hockey", "cricket", "mma", "rugby", "formula-1"];
const SPORT_BY_SOURCE: Record<string, SportKey> = {
  "api-nba": "basketball", "api-american-football": "american-football", livetennisapi: "tennis",
  "api-hockey": "hockey", cricketdata: "cricket", "api-mma": "mma", "api-rugby": "rugby", "jolpica-f1": "formula-1",
  // Highlightly (owner, 22 Dec 2026): extra soccer competitions, NHL games and college basketball.
  "highlightly-soccer": "football", "highlightly-nhl": "hockey", "highlightly-ncaab": "basketball",
};

export function sportOf(market: Groupable): SportKey {
  if (SPORT_KEYS.includes(market.sport as SportKey)) return market.sport as SportKey;
  const bySource = SPORT_BY_SOURCE[(market.resolutionRule?.sourceId ?? "").trim().toLowerCase()];
  if (bySource) return bySource;
  const words = text(market);
  if (/\b(nfl|american football|gridiron)\b/.test(words)) return "american-football";
  if (/\b(nhl|ice hockey|hockey|stanley cup)\b/.test(words)) return "hockey";
  if (/\b(nba|basketball|court|three[- ]pointer|dunk)\b/.test(words)) return "basketball";
  if (/\b(tennis|wimbledon|atp|wta|grand slam|set point)\b/.test(words)) return "tennis";
  return "football";
}

/** The kind of digital asset: regional tokens come from Asset Chain or the regional CoinGecko list, stablecoins by id or wording. */
export function digitalAssetGroupOf(market: Groupable): "major" | "stablecoin" | "regional" {
  const source = (market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
  if (source === "dexscreener" || source === "assetchain" || source === "assetclaw" || source === "assetchain-network") return "regional";
  const coinId = (market.resolutionRule?.query?.coinId ?? "").trim().toLowerCase();
  if (REGIONAL_COIN_IDS.has(coinId)) return "regional";
  if (STABLECOIN_IDS.has(coinId)) return "stablecoin";
  if (/\b(stablecoins?|usdt|usdc|dai|tether|pegged?|depeg)\b/.test(text(market))) return "stablecoin";
  return "major";
}

/** The sub-tabs for a category, or none when the category has no sub-tabs. */
export function subTabsFor(category: string, isTestnet = false): SubTab[] {
  if (category === "Sports") return SPORT_TABS;
  if (category === "Digital Assets") return DIGITAL_ASSET_TABS;
  if (category === "Regional") return isTestnet ? REGIONAL_TABS.filter((tab) => !tab.mainnetOnly) : REGIONAL_TABS;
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

/** How long a market runs, for the Today / This week / This month / This year filter (Milestone 3). */
export type DurationTab = "any" | "today" | "week" | "month" | "year";
export const DURATION_TABS: ReadonlyArray<readonly [DurationTab, string]> = [
  ["any", "Any time"], ["today", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"],
];

/** Pure: which duration tab a market belongs to, from when it closes. Closed or unknown markets match only "any". */
export function durationOf(closesAt: string | null | undefined, now: number = Date.now()): Exclude<DurationTab, "any"> | null {
  const close = Date.parse(closesAt ?? "");
  if (!Number.isFinite(close) || close <= now) return null;
  const hours = (close - now) / 3_600_000;
  if (hours <= 24) return "today";
  if (hours <= 24 * 7) return "week";
  if (hours <= 24 * 31) return "month";
  return "year";
}
