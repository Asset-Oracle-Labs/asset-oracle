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
