/**
 * The category row at the top of Home (owner, 22 Dec 2026): Live, Crypto, Sports, RWA, Economics, Culture, Weather
 * and Community, in that order, on one line that scrolls sideways. A tap shows that category's live markets in the
 * card below. A category's subcategories show as a second row once it is picked; an empty list shows none.
 * Crypto (owner, 22 Dec 2026): Quick Rounds, Range Markets, 15 minutes, 24 hours, 7 days and NFT.
 */
import { isCommunityMarket } from "../utils/communityMarket";
import { digitalAssetGroupOf, regionalGroupOf } from "../utils/marketGroups";

export type HomeCategoryMarket = {
  question: string;
  description?: string | null;
  category: string;
  closesAt?: string;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null;
};

/**
 * A subcategory either filters the live markets (`matches`) or shows a section of its own as it is on the Markets
 * page (`view`: Quick Rounds or the range markets).
 */
export type HomeSubcategory =
  | { key: string; label: string; matches: (market: HomeCategoryMarket) => boolean; view?: undefined }
  | { key: string; label: string; view: "quick-rounds" | "range"; matches?: undefined };

export type HomeCategory = {
  key: "live" | "crypto" | "sports" | "rwa" | "economics" | "culture" | "weather" | "community";
  label: string;
  matches: (market: HomeCategoryMarket) => boolean;
  /** Filled in once the owner names them. */
  subcategories: HomeSubcategory[];
};

const sourceOf = (market: HomeCategoryMarket) => String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
// Same test as utils/outcomeGroups isRangeMarket: a range set's markets share a "range:" group key.
const isRange = (market: HomeCategoryMarket) => String(market.resolutionRule?.query?.groupKey ?? "").trim().toLowerCase().startsWith("range:");
const periodOf = (market: HomeCategoryMarket) => String(market.resolutionRule?.query?.period ?? "").trim().toLowerCase();
const isNftMarket = (market: HomeCategoryMarket) => sourceOf(market) === "assetclaw"
  && String(market.resolutionRule?.query?.tokenSymbol ?? "").trim().toUpperCase() !== "WNT";

const isRegionalGroup = (market: HomeCategoryMarket, group: ReturnType<typeof regionalGroupOf>) =>
  market.category === "Regional" && regionalGroupOf(market as Parameters<typeof regionalGroupOf>[0]) === group;

export const HOME_CATEGORIES: readonly HomeCategory[] = [
  { key: "live", label: "Live", matches: () => true, subcategories: [] },
  { key: "crypto", label: "Crypto", matches: (market) => market.category === "Digital Assets", subcategories: [
    { key: "quick-rounds", label: "Quick Rounds", view: "quick-rounds" },
    { key: "range", label: "Range Markets", view: "range" },
    // 15-minute markets on Bitcoin, Ethereum, Solana, HYPE, Zcash, XRP and XRWA: the server marks them with query.period "15m".
    { key: "15m", label: "15 minutes", matches: (market) => periodOf(market) === "15m" },
    // Regional tokens (WKC, GTAN, TAT, WNT and the rest): 24-hour markets (owner, 22 Dec 2026).
    { key: "24h", label: "24 hours", matches: (market) => !isRange(market) && !isNftMarket(market)
      && periodOf(market) !== "15m" && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "regional" },
    // Stablecoins: 7-day markets (owner, 22 Dec 2026).
    { key: "7d", label: "7 days", matches: (market) => !isRange(market)
      && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "stablecoin" },
    // AssetClaw: its NFT, chain and pool markets. WNT's own markets are a regional token's, under 24 hours.
    { key: "nft", label: "NFT", matches: (market) => isNftMarket(market) },
  ] },
  { key: "sports", label: "Sports", matches: (market) => market.category === "Sports", subcategories: [] },
  { key: "rwa", label: "RWA", matches: (market) => market.category === "RWA", subcategories: [] },
  { key: "economics", label: "Economics", matches: (market) => market.category === "Economics", subcategories: [] },
  // Culture: Wikipedia page-view markets. Weather: Open-Meteo temperature and rain markets.
  { key: "culture", label: "Culture", matches: (market) => isRegionalGroup(market, "culture"), subcategories: [] },
  { key: "weather", label: "Weather", matches: (market) => isRegionalGroup(market, "weather"), subcategories: [] },
  // Community: markets people proposed, decided by validators or carrying the proposer's picture, in any category.
  { key: "community", label: "Community", matches: (market) => isCommunityMarket(market as Parameters<typeof isCommunityMarket>[0]), subcategories: [] },
];

/** Pure: the markets a category (and, if given, one of its filtering subcategories) shows, in the order given. */
export function marketsInHomeCategory<T extends HomeCategoryMarket>(markets: readonly T[], key: HomeCategory["key"], subKey?: string | null): T[] {
  const category = HOME_CATEGORIES.find((item) => item.key === key) ?? HOME_CATEGORIES[0];
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) : undefined;
  return markets.filter((market) => category.matches(market) && (!sub?.matches || sub.matches(market)));
}
