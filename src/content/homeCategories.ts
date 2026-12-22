/**
 * The category row under Home's "All markets" (owner, 22 Dec 2026): Crypto, Sports, RWA, Economics, Culture, Weather
 * and Community, in that order, on one line that scrolls sideways. Live left this row the same day for the top row's
 * Live tab. A tap shows that category's live markets below. A category's subcategories show as a second row once it is picked; an empty list shows none.
 * Crypto (owner, 22 Dec 2026): All, Quick Rounds, Range Markets, 24 hours, 7 days and NFT. A 15-minute tab was dropped
 * the same day: Zcash, HYPE and XRP joined the 5-minute Quick Rounds instead.
 * Sports (owner, 22 Dec 2026): All, Soccer, Basketball, NFL, Hockey, UFC and Tennis, each with its own picture.
 */
import { isCommunityMarket } from "../utils/communityMarket";
import { digitalAssetGroupOf, regionalGroupOf, sportOf, type SportKey } from "../utils/marketGroups";

export type HomeCategoryMarket = {
  question: string;
  description?: string | null;
  category: string;
  closesAt?: string;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null; query?: Record<string, unknown> | null } | null;
};

/**
 * A subcategory either filters the live markets (`matches`) or shows a section of its own as it is on the Markets
 * page (`view`: Quick Rounds or the range markets).
 */
export type HomeSubcategory =
  | { key: string; label: string; icon?: string; matches: (market: HomeCategoryMarket) => boolean; view?: undefined }
  | { key: string; label: string; icon?: string; view: "quick-rounds" | "range"; matches?: undefined };

/** The "All" tab that opens a category's subcategory row: every market in the category. Picked when the category is. */
export const ALL_SUBCATEGORY_KEY = "all";

export type HomeCategory = {
  key: "crypto" | "sports" | "rwa" | "economics" | "culture" | "weather" | "community";
  label: string;
  matches: (market: HomeCategoryMarket) => boolean;
  /** Filled in once the owner names them. */
  subcategories: HomeSubcategory[];
};

const sourceOf = (market: HomeCategoryMarket) => String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
// Same test as utils/outcomeGroups isRangeMarket: a range set's markets share a "range:" group key.
const isRange = (market: HomeCategoryMarket) => String(market.resolutionRule?.query?.groupKey ?? "").trim().toLowerCase().startsWith("range:");
/**
 * AssetClaw's own markets (owner, 22 Dec 2026): its Genesis NFT mints and sales, the Asset Chain Pulse and whale trades.
 * SHALOM, WNT and the other token markets read from AssetClaw too, but they are regional token markets (24 hours).
 */
const ASSETCLAW_OWN_METRICS = /^(nft_|chain_pulse$|whale_trades_)/;
const isNftMarket = (market: HomeCategoryMarket) => sourceOf(market) === "assetclaw"
  && ASSETCLAW_OWN_METRICS.test(String(market.resolutionRule?.metric ?? "").trim().toLowerCase());

const isRegionalGroup = (market: HomeCategoryMarket, group: ReturnType<typeof regionalGroupOf>) =>
  market.category === "Regional" && regionalGroupOf(market as Parameters<typeof regionalGroupOf>[0]) === group;

/** A Sports tab: one game, with its picture in public/sports (Microsoft Fluent Emoji, MIT). */
function sportTab(key: string, label: string, sport: SportKey): HomeSubcategory {
  return { key, label, icon: `/sports/${key}.webp`, matches: (market) => sportOf(market as Parameters<typeof sportOf>[0]) === sport };
}

const ALL_TAB: HomeSubcategory = { key: ALL_SUBCATEGORY_KEY, label: "All", matches: () => true };

/**
 * Tabs the owner named before saying which markets go under each (22 Dec 2026): they show no markets yet. Give a tab
 * its own `matches` once the owner says what belongs there.
 */
function placeholderTabs(tabs: ReadonlyArray<readonly [string, string]>): HomeSubcategory[] {
  return tabs.map(([key, label]) => ({ key, label, matches: () => false }));
}

export const HOME_CATEGORIES: readonly HomeCategory[] = [
  { key: "crypto", label: "Crypto", matches: (market) => market.category === "Digital Assets", subcategories: [
    { key: ALL_SUBCATEGORY_KEY, label: "All", matches: () => true },
    { key: "quick-rounds", label: "Quick Rounds", view: "quick-rounds" },
    { key: "range", label: "Range Markets", view: "range" },
    // Regional tokens (WKC, GTAN, TAT, SHALOM, WNT and the rest): 24-hour markets (owner, 22 Dec 2026).
    { key: "24h", label: "24 hours", matches: (market) => !isRange(market) && !isNftMarket(market) && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "regional" },
    // Stablecoins: 7-day markets (owner, 22 Dec 2026).
    { key: "7d", label: "7 days", matches: (market) => !isRange(market)
      && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "stablecoin" },
    // AssetClaw's own markets: Genesis NFTs, the Pulse and whale trades. SHALOM and WNT are under 24 hours.
    { key: "nft", label: "NFT", matches: (market) => isNftMarket(market) },
  ] },
  { key: "sports", label: "Sports", matches: (market) => market.category === "Sports", subcategories: [
    { key: ALL_SUBCATEGORY_KEY, label: "All", icon: "/sports/all.webp", matches: () => true },
    sportTab("soccer", "Soccer", "football"),
    sportTab("basketball", "Basketball", "basketball"),
    sportTab("nfl", "NFL", "american-football"),
    sportTab("hockey", "Hockey", "hockey"),
    sportTab("ufc", "UFC", "mma"),
    sportTab("tennis", "Tennis", "tennis"),
  ] },
  // RWA (owner, 22 Dec 2026): All, then Stock, Yield, Fintech, Commodities and Wealth.
  { key: "rwa", label: "RWA", matches: (market) => market.category === "RWA", subcategories: [
    ALL_TAB,
    ...placeholderTabs([["stock", "Stock"], ["yield", "Yield"], ["fintech", "Fintech"], ["commodities", "Commodities"], ["wealth", "Wealth"]]),
  ] },
  // Economics (owner, 22 Dec 2026): All, then Inflation, Interest rate and Unemployment.
  { key: "economics", label: "Economics", matches: (market) => market.category === "Economics", subcategories: [
    ALL_TAB,
    ...placeholderTabs([["inflation", "Inflation"], ["interest-rate", "Interest rate"], ["unemployment", "Unemployment"]]),
  ] },
  // Culture: Wikipedia page-view markets. Weather: Open-Meteo temperature and rain markets.
  { key: "culture", label: "Culture", matches: (market) => isRegionalGroup(market, "culture"), subcategories: [] },
  // Weather (owner, 22 Dec 2026): All, then Temperature and Climate.
  { key: "weather", label: "Weather", matches: (market) => isRegionalGroup(market, "weather"), subcategories: [
    ALL_TAB,
    ...placeholderTabs([["temperature", "Temperature"], ["climate", "Climate"]]),
  ] },
  // Community: markets people proposed, decided by validators or carrying the proposer's picture, in any category.
  { key: "community", label: "Community", matches: (market) => isCommunityMarket(market as Parameters<typeof isCommunityMarket>[0]), subcategories: [] },
];

/** The subcategory picked when a category is tapped: its All tab if it has one, else none. */
export function defaultSubcategoryKey(key: HomeCategory["key"]): string | null {
  const category = HOME_CATEGORIES.find((item) => item.key === key);
  return category?.subcategories.some((sub) => sub.key === ALL_SUBCATEGORY_KEY) ? ALL_SUBCATEGORY_KEY : null;
}

/** Pure: the markets a category (and, if given, one of its filtering subcategories) shows, in the order given. */
export function marketsInHomeCategory<T extends HomeCategoryMarket>(markets: readonly T[], key: HomeCategory["key"], subKey?: string | null): T[] {
  const category = HOME_CATEGORIES.find((item) => item.key === key) ?? HOME_CATEGORIES[0];
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) : undefined;
  return markets.filter((market) => category.matches(market) && (!sub?.matches || sub.matches(market)));
}
