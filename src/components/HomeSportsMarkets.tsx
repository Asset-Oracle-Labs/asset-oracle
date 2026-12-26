import { NETWORK } from "../config/network";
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
export default function HomeSportsMarkets({ markets, onOpenMarket, drift }: { markets: DisplayMarket[]; onOpenMarket: (market: DisplayMarket) => void; drift?: "left" | "right" }) {
  const [openMatchKey, setOpenMatchKey] = useHomeViewState<string | null>("match", null);
  const row = useRef<HTMLDivElement>(null);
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
  // Discover (owner, 23 Dec 2026): the row can drift on its own like the other Discover rows; the first cards are drawn
  // again after the last so it loops without a gap.
  const cloneCount = useDriftRow(row, { direction: drift ?? "left", enabled: Boolean(drift), itemCount: cards.length, complete: true });

  return (
    <div className="markets-section home-sports-markets">
      {NETWORK.name === "testnet" && (
        <a className="mc-home-link" href="/match-cards" onClick={(event) => {
          event.preventDefault();
          window.history.pushState({}, "", "/match-cards");
          window.dispatchEvent(new PopStateEvent("popstate"));
        }}>Match cards: one stake across every market of a game <ArrowUpRight size={15} aria-hidden="true" /></a>
      )}
      <div className="market-grid" ref={row}>
        {cards.map((card) => card.node)}
        {cards.slice(0, cloneCount).map((card) => cloneElement(card.node, { key: `loop-${String(card.node.key)}` }))}
      </div>
      {openMatch && <MatchPicks group={openMatch} onClose={() => setOpenMatchKey(null)} />}
    </div>
  );
}
