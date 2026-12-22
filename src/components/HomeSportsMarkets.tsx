import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { DisplayMarket } from "../pages/HomePage";
import MatchCard from "./MatchCard";
import MatchPicks from "./MatchPicks";
import { groupByMatch } from "../utils/matchCards";
import { categoryLine, formatClosesIn } from "../utils/marketCard";
import { sportOf } from "../utils/marketGroups";
import { useFitCards } from "../hooks/useFitCards";

/**
 * Home's Sports list (owner, 22 Dec 2026): the soccer, basketball, NFL, hockey, UFC and tennis markets that moved off
 * the Markets page. Each match shows as one card, as it did on the Markets page; a tap opens its picks. A market that
 * shown alone gets a plain card that opens the market.
 */
export default function HomeSportsMarkets({ markets, onOpenMarket }: { markets: DisplayMarket[]; onOpenMarket: (market: DisplayMarket) => void }) {
  const [openMatchKey, setOpenMatchKey] = useState<string | null>(null);
  useFitCards();
  const ordered = [...markets].sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));
  const { groups, singles } = groupByMatch(ordered);
  const openMatch = openMatchKey ? groups.find((group) => group.key === openMatchKey) ?? null : null;
  const cards = [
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

  return (
    <div className="markets-section home-sports-markets">
      <div className="market-grid">{cards.map((card) => card.node)}</div>
      {openMatch && <MatchPicks group={openMatch} onClose={() => setOpenMatchKey(null)} />}
    </div>
  );
}
