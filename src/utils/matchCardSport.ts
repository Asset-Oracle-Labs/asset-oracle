import type { HomeCategoryMarket } from "../content/homeCategories";

/** The Home Sports tab each match card sits under (owner, 26 Dec 2026: soccer under Soccer, basketball under Basketball). */
const TAB_OF_SPORT: Record<string, string> = {
  football: "soccer", "highlightly-soccer": "soccer", nba: "basketball", ncaab: "basketball", nfl: "nfl", nhl: "hockey",
  ufc: "ufc", tennis: "tennis", rugby: "rugby", cricket: "cricket", f1: "f1",
};

export type CardForTab = { sport: string; title: string; competition?: string | null; home?: string | null; away?: string | null };

/** Pure: the Sports tab key a card belongs to. */
export function sportTabOfCard(card: Pick<CardForTab, "sport">): string {
  return TAB_OF_SPORT[card.sport] ?? "other";
}

/** Pure: a card in the shape Home's tab and competition filters read, so a soccer card lands under its competition. */
export function cardAsMarket(card: CardForTab): HomeCategoryMarket {
  return {
    question: card.title,
    category: "Sports",
    resolutionRule: { query: { competition: card.competition ?? "", homeTeam: card.home ?? "", awayTeam: card.away ?? "" } },
  };
}

/** A team name in one comparable form ("Brighton Hove" and "brighton  hove" match). */
const cleanTeam = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Pure: whether two team names are the same team. Providers name teams differently: the NBA single markets say
 * "Rockets" where the card says "Houston Rockets" (27 Dec 2026), so a name that ends with the other's whole words counts.
 */
export function sameTeam(a: string, b: string): boolean {
  const x = cleanTeam(a), y = cleanTeam(b);
  if (!x || !y) return false;
  return x === y || x.endsWith(` ${y}`) || y.endsWith(` ${x}`);
}

/** Pure: whether a single market's game (home, away) is the game on a card. */
export function sameGame(home: string, away: string, cardHome: string, cardAway: string): boolean {
  return sameTeam(home, cardHome) && sameTeam(away, cardAway);
}

/** The providers whose single game markets match cards replaced (the backend's REPLACED_SINGLE_SOURCES). */
const REPLACED_SOURCES = new Set(["football-data", "highlightly-soccer", "api-nba", "api-american-football", "highlightly-nhl", "highlightly-ncaab", "api-rugby", "highlightly-nba"]);

/**
 * Pure: whether a market is one of the old single game markets that match cards replaced. While match cards are on,
 * these never show in Sports, card or no card (owner, 27 Dec 2026). They still close and pay out as usual.
 */
export function replacedByCards(market: { resolutionRule?: unknown }): boolean {
  const source = (market.resolutionRule as { sourceId?: unknown } | null | undefined)?.sourceId;
  return typeof source === "string" && REPLACED_SOURCES.has(source);
}

/**
 * Pure: the live markets to show outside Sports (Home's Trending and Live, Discover's rows, strip and spotlight). While
 * match cards are on, the old single game markets are left out there too, so a game only ever opens as its card
 * (owner, 27 Dec 2026). Markets waiting for a result, disputed, refunded or settled are not passed here and still show.
 */
export function withoutReplaced<T extends { resolutionRule?: unknown }>(markets: readonly T[], cardsOn: boolean): T[] {
  return cardsOn ? markets.filter((market) => !replacedByCards(market)) : [...markets];
}

/** Pure: the match cards a Home rail tab shows: every open card under Live, the ones with a stake under Trending. */
export function railCards<T extends { id: string }>(tab: string, cards: readonly T[], staked: (card: T) => boolean): T[] {
  if (tab === "live") return [...cards];
  if (tab === "trending") return cards.filter(staked);
  return [];
}

/**
 * Whether match cards are on (owner, 27 Dec 2026). While the card list is still loading it counts as on, so the old
 * single game markets don't flash up in Trending, Live, Discover or Sports for a moment and then disappear.
 */
export function cardsSwitchedOn(query: { data?: { enabled: boolean }; isPending: boolean; fetchStatus: string }): boolean {
  if (query.data) return query.data.enabled === true;
  return query.isPending && query.fetchStatus === "fetching";
}
