import type { DisplayMarket } from "./HomePage";
import MarketCardRow from "../components/MarketCardRow";
import HomeSportsMarkets from "../components/HomeSportsMarkets";
import RangeMarketsSection from "../components/RangeMarketsSection";
import { useOpenMatchCards } from "./MatchCardsPage";
import { cardsSwitchedOn, withoutReplaced } from "../utils/matchCardSport";
import DiscoverOddsStrip from "../components/DiscoverOddsStrip";
import DiscoverSpotlight from "../components/DiscoverSpotlight";
import { MarketGridSkeleton } from "../components/Skeletons";
import { DISCOVER_ACCENTS, discoverOtherSections, discoverSections, discoverSpotlight, driftDirection, isRangeLevel } from "../content/discover";
import { useMarketOfTheDay } from "../data/queries";
import { useFitCards } from "../hooks/useFitCards";
import "./bottomBarPages.css";
import "./discoverMotion.css";

type DiscoverPageProps = {
  /** Live markets only, most active first. */
  markets: DisplayMarket[];
  /** Every market but the range sets, with its on-chain status, most active first: the source of the other side. */
  otherMarkets: DisplayMarket[];
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  marketsLoading: boolean;
  marketsError: string;
  onRetryMarkets: () => void;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  onVerify: (market: DisplayMarket) => void;
};

/**
 * Discover (owner, 22 Dec 2026): every live market, arranged by category. Each category is one sideways row of normal
 * market cards; Sports keeps its match cards. The Markets page was removed the same day, so Discover's other side
 * carries the markets only that page showed: the owner's headline markets, markets waiting for a result and cancelled
 * markets. The track record has its own page, linked only from the footer.
 *
 * Motion (owner, 23 Dec 2026, a mix of three demos): a strip of live odds runs across the top, a Spotlight stage plays
 * one market from each category in turn, and every row drifts sideways on its own, neighbouring rows in opposite
 * directions. Discover only: Home keeps its still rows. Everything stops with the device's reduce-motion setting.
 */
export default function DiscoverPage({ markets, otherMarkets, liveMarketIds, settledMarketIds, marketsLoading, marketsError, onRetryMarkets, onOpenMarket, onVerify }: DiscoverPageProps) {
  useFitCards();
  const motd = useMarketOfTheDay().data ?? null;
  // Match cards (owner, 27 Dec 2026): while they are on, the old single game markets leave Discover's live rows, odds
  // strip and spotlight, so a game only shows, and opens, as its card in the Sports row, as on Home.
  const cardQuery = useOpenMatchCards();
  const cardList = cardQuery.data;
  const liveMarkets = withoutReplaced(markets, cardsSwitchedOn(cardQuery));
  const categorySections = discoverSections(liveMarkets);
  // Sports stays listed while cards are open, even once its single markets have closed.
  const openCards = cardList?.cards.length ?? 0;
  const sportsCardsOnly = openCards > 0 && !categorySections.some((section) => section.key === "sports")
    ? [{ key: "sports", label: "Sports", markets: [] as DisplayMarket[] }] : [];
  // Range sets (owner, 27 Dec 2026): one card per set, as on Home's Range and FX rate tabs, in a row of their own.
  const rangeLevels = markets.filter(isRangeLevel);
  const rangeSets = new Set(rangeLevels.map((market) => String((market.resolutionRule?.query as { groupKey?: unknown } | undefined)?.groupKey ?? "").toLowerCase())).size;
  const rangeSection = rangeLevels.length > 0 ? [{ key: "range", label: "Range", markets: [] as DisplayMarket[] }] : [];
  const sections = [
    ...sportsCardsOnly,
    ...categorySections,
    ...rangeSection,
    ...discoverOtherSections(otherMarkets, liveMarketIds, settledMarketIds, motd?.id ?? null),
  ];
  const accentOf = new Map(categorySections.flatMap((section) => section.markets.map((market) => [market.id, DISCOVER_ACCENTS[section.key] ?? DISCOVER_ACCENTS.more!] as const)));
  const stripItems = liveMarkets.filter((market) => accentOf.has(market.id)).map((market) => ({ market, accent: accentOf.get(market.id)! }));
  const ready = !marketsLoading && !marketsError;
  return (
    <section className="page-section bar-page" aria-labelledby="discover-title">
      {ready && <DiscoverOddsStrip items={stripItems} onOpenMarket={onOpenMarket} />}
      <h1 id="discover-title" className="bar-page-title">Discover</h1>
      <p className="bar-page-lede">{marketsLoading ? "Every live market, by category." : `${liveMarkets.length - rangeLevels.length + rangeSets + openCards} live ${liveMarkets.length - rangeLevels.length + rangeSets + openCards === 1 ? "market" : "markets"}, by category.`}</p>
      {marketsLoading ? (
        <MarketGridSkeleton count={2} />
      ) : marketsError ? (
        <div className="bar-empty" role="status">
          Markets aren&apos;t available right now. <button className="text-action" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : sections.length === 0 ? (
        <p className="bar-empty" role="status">No live markets right now.</p>
      ) : (
        <>
          <DiscoverSpotlight slides={discoverSpotlight(categorySections)} onOpenMarket={onOpenMarket} />
          {sections.map((section, index) => (
            <section key={section.key} className="bar-section" aria-labelledby={`discover-${section.key}`}>
              <h2 id={`discover-${section.key}`} className="bar-section-title">{section.label} <span>{section.key === "range" ? rangeSets : section.markets.length + (section.key === "sports" ? openCards : 0)}</span></h2>
              {section.key === "range"
                ? <RangeMarketsSection rangeMarkets={rangeLevels} settledMarketIds={settledMarketIds} marketOutcomes={new Map()} marketsLoading={false}
                    marketsError="" onRetryMarkets={onRetryMarkets} onVerify={onVerify} onOpenMarket={onOpenMarket} />
                : section.key === "sports"
                ? <HomeSportsMarkets markets={section.markets} onOpenMarket={onOpenMarket} drift={driftDirection(index)} />
                : <MarketCardRow markets={section.markets} listKey={`discover:${section.key}`} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
                    onOpenMarket={onOpenMarket} onVerify={onVerify} drift={driftDirection(index)} ariaLabel={`${section.label} markets`} />}
            </section>
          ))}
        </>
      )}
    </section>
  );
}
