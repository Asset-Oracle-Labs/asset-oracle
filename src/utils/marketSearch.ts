/**
 * The Search page (owner, 22 Dec 2026): find any market by its number ("12" or "#12") or by what it is about
 * ("bitcoin", "arsenal", "naira", "crypto"). Pure, so it is easy to test.
 */
export type SearchableMarket = {
  id: string;
  question: string;
  description?: string | null;
  category: string;
  label?: string;
  symbol?: string | null;
  sport?: string | null;
  onchainMarketId?: string | null;
  resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null;
};

// The words people use for a category that the category's own name doesn't contain.
const CATEGORY_WORDS: Record<string, string> = {
  "Digital Assets": "crypto coin token",
  Sports: "sport match game",
  RWA: "real world asset",
  Economics: "economy currency rate",
  Regional: "weather culture community",
};
const SPORT_WORDS: Record<string, string> = { football: "soccer", "american-football": "nfl", mma: "ufc", "formula-1": "f1" };

function haystack(market: SearchableMarket): string {
  const query = market.resolutionRule?.query ?? {};
  const pick = (key: string) => (typeof query[key] === "string" ? String(query[key]) : "");
  return [
    market.question, market.description ?? "", market.category, market.label ?? "", market.symbol ?? "",
    CATEGORY_WORDS[market.category] ?? "", market.sport ?? "", SPORT_WORDS[market.sport ?? ""] ?? "",
    pick("coinId"), pick("tokenSymbol"), pick("homeTeam"), pick("awayTeam"), pick("competition"), pick("base"), pick("quote"),
    market.resolutionRule?.sourceId ?? "",
  ].join(" ").toLowerCase();
}

/** Markets matching the search, a market whose number was typed first; nothing for an empty search. */
export function searchMarkets<T extends SearchableMarket>(markets: readonly T[], text: string): T[] {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  const number = /^#?\s*([1-9][0-9]*)$/.exec(query)?.[1];
  const byNumber = number ? markets.filter((market) => market.onchainMarketId === number) : [];
  const words = query.replace(/^#/, "").split(/\s+/).filter(Boolean);
  const byWords = markets.filter((market) => !byNumber.includes(market) && words.every((word) => haystack(market).includes(word)));
  return [...byNumber, ...byWords];
}
