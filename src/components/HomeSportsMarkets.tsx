import PoolMatchCard from "./PoolMatchCard";
import { cardsSwitchedOn, replacedByCards, sameGame } from "../utils/matchCardSport";
import { MatchCardSheet, useOpenMatchCards, type MatchCardSummary } from "../pages/MatchCardsPage";
import { cloneElement, useRef } from "react";
import { useHomeViewState } from "../ui/homeView";
import { useDriftRow } from "../hooks/useDriftRow";
import { ArrowUpRight } from "lucide-react";
import type { DisplayMarket } from "../pages/HomePage";
import MatchCard from "./MatchCard";
import MatchPicks from "./MatchPicks";
import { groupByMatch } from "../utils/matchCards";
import { categoryLine, formatClosesIn } from "../utils/marketCard";
import { sportOf } from "../utils/marketGroups";

/**
 * Home's Sports list (owner, 22 Dec 2026): the soccer, basketball, NFL, hockey, UFC and tennis markets that moved off
 * the Markets page. Each match shows as one card, as it did on the Markets page; a tap opens its picks. A market that
 * shown alone gets a plain card that opens the market.
 */
export default function HomeSportsMarkets({ markets, cards: tabCards, onOpenMarket, drift }: {
  markets: DisplayMarket[];
  /** The match cards for this tab (Home passes its sport tab's cards); Discover leaves it out and shows them all. */
  cards?: MatchCardSummary[];
  onOpenMarket: (market: DisplayMarket) => void;
  drift?: "left" | "right";
}) {
  const [openMatchKey, setOpenMatchKey] = useHomeViewState<string | null>("match", null);
  const row = useRef<HTMLDivElement>(null);
  // Match cards (owner, 26 Dec 2026, Option 1): each game with a card shows once, as its card; the game's old single
  // markets are left out here so they don't show beside it (no new ones are made, and open ones close on their own).
  const cardQuery = useOpenMatchCards();
  const cardList = cardQuery.data;
  const allCards = cardList?.cards ?? [];
  const poolCards = tabCards ?? allCards;
  // Owner, 27 Dec 2026: while match cards are on, the old single game markets never show in Sports, card or no card.
  const cardsOn = cardsSwitchedOn(cardQuery);
  const [openPoolId, setOpenPoolId] = useHomeViewState<string | null>("match-card", null);
  const openPool = openPoolId ? poolCards.find((card) => card.id === openPoolId) ?? null : null;
  const covered = poolCards.map((card) => ({ home: card.home ?? "", away: card.away ?? "", at: Date.parse(card.lockTime) }));
  const ordered = [...markets].filter((market) => !(cardsOn && replacedByCards(market)) && !coveredByCard(market, covered)).sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));
  const { groups, singles } = groupByMatch(ordered);
  const openMatch = openMatchKey ? groups.find((group) => group.key === openMatchKey) ?? null : null;
  const cards = [
    ...poolCards.map((card) => ({ at: Date.parse(card.lockTime), node: (
      <PoolMatchCard key={`card-${card.id}`} card={card} onOpen={() => setOpenPoolId(card.id)} />
    ) })),
    ...groups.map((group) => ({ at: Date.parse(group.closesAt), node: (
      <MatchCard key={`match-${group.key}`} group={group} kicker={categoryLine("Sports", sportOf(group.markets[0]!))} onOpen={() => setOpenMatchKey(group.key)} />
    ) })),
    ...singles.map((market) => ({ at: Date.parse(market.closesAt), node: (
      <article key={market.id} className="market-card market-card-compact home-sports-single">
        <div className="market-card-top"><span className="market-category market-card-kicker">{categoryLine("Sports", sportOf(market))}</span></div>
        <h3>{market.question}</h3>
        <p className="market-card-footline">{formatClosesIn(market.closesAt)}</p>
        <button type="button" className="market-card-link" onClick={() => onOpenMarket(market)}>Open market <ArrowUpRight size={15} aria-hidden="true" /></button>
      </article>
    ) })),
  ].sort((a, b) => (Number.isNaN(a.at) ? 1 : Number.isNaN(b.at) ? -1 : a.at - b.at));
  // Discover (owner, 23 Dec 2026): the row can drift on its own like the other Discover rows; the first cards are drawn
  // again after the last so it loops without a gap.
  const cloneCount = useDriftRow(row, { direction: drift ?? "left", enabled: Boolean(drift), itemCount: cards.length, complete: true });

  if (cards.length === 0) return <div className="featured-market-placeholder" role="status"><strong>No live sports markets right now.</strong></div>;
  return (
    <div className="markets-section home-sports-markets">
      <div className="market-grid" ref={row}>
        {cards.map((card) => card.node)}
        {cards.slice(0, cloneCount).map((card) => cloneElement(card.node, { key: `loop-${String(card.node.key)}` }))}
      </div>
      {openMatch && <MatchPicks group={openMatch} onClose={() => setOpenMatchKey(null)} />}
      {openPool && <MatchCardSheet card={openPool} onClose={() => setOpenPoolId(null)} />}
    </div>
  );
}

/** A single market is left out when a card covers its game: the same teams, kicking off within a few hours. */
function coveredByCard(market: DisplayMarket, cards: ReadonlyArray<{ home: string; away: string; at: number }>): boolean {
  const query = (market as { resolutionRule?: { query?: Record<string, unknown> } }).resolutionRule?.query;
  const home = typeof query?.homeTeam === "string" ? query.homeTeam : "";
  const away = typeof query?.awayTeam === "string" ? query.awayTeam : "";
  const closes = Date.parse(market.closesAt);
  return Boolean(home && away) && cards.some((card) => sameGame(home, away, card.home, card.away)
    && (Number.isNaN(closes) || Number.isNaN(card.at) || Math.abs(closes - card.at) < 6 * 3_600_000));
}
