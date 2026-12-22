/**
 * The category row at the top of Home (owner, 22 Dec 2026): Live, Crypto, Sports, RWA, Economics, Culture, Weather
 * and Community, in that order, on one line that scrolls sideways. A tap shows that category's live markets in the
 * card below. Each category can hold subcategories, which the owner will name next; an empty list shows none.
 */
import { isCommunityMarket } from "../utils/communityMarket";
import { regionalGroupOf } from "../utils/marketGroups";

export type HomeCategoryMarket = {
  question: string;
  description?: string | null;
  category: string;
  closesAt?: string;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null;
};

export type HomeSubcategory = { key: string; label: string; matches: (market: HomeCategoryMarket) => boolean };

export type HomeCategory = {
  key: "live" | "crypto" | "sports" | "rwa" | "economics" | "culture" | "weather" | "community";
  label: string;
  matches: (market: HomeCategoryMarket) => boolean;
  /** Filled in once the owner names them. */
  subcategories: HomeSubcategory[];
};

const isRegionalGroup = (market: HomeCategoryMarket, group: ReturnType<typeof regionalGroupOf>) =>
  market.category === "Regional" && regionalGroupOf(market as Parameters<typeof regionalGroupOf>[0]) === group;

export const HOME_CATEGORIES: readonly HomeCategory[] = [
  { key: "live", label: "Live", matches: () => true, subcategories: [] },
  { key: "crypto", label: "Crypto", matches: (market) => market.category === "Digital Assets", subcategories: [] },
  { key: "sports", label: "Sports", matches: (market) => market.category === "Sports", subcategories: [] },
  { key: "rwa", label: "RWA", matches: (market) => market.category === "RWA", subcategories: [] },
  { key: "economics", label: "Economics", matches: (market) => market.category === "Economics", subcategories: [] },
  // Culture: Wikipedia page-view markets. Weather: Open-Meteo temperature and rain markets.
  { key: "culture", label: "Culture", matches: (market) => isRegionalGroup(market, "culture"), subcategories: [] },
  { key: "weather", label: "Weather", matches: (market) => isRegionalGroup(market, "weather"), subcategories: [] },
  // Community: markets people proposed, decided by validators or carrying the proposer's picture, in any category.
  { key: "community", label: "Community", matches: (market) => isCommunityMarket(market as Parameters<typeof isCommunityMarket>[0]), subcategories: [] },
];

/** Pure: the markets a category shows, in the order given. */
export function marketsInHomeCategory<T extends HomeCategoryMarket>(markets: readonly T[], key: HomeCategory["key"]): T[] {
  const category = HOME_CATEGORIES.find((item) => item.key === key) ?? HOME_CATEGORIES[0];
  return markets.filter((market) => category.matches(market));
}
