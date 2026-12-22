import type { DisplayMarket } from "./HomePage";
import MarketCardRow from "../components/MarketCardRow";
import HomeSportsMarkets from "../components/HomeSportsMarkets";
import { MarketGridSkeleton } from "../components/Skeletons";
import { discoverOtherSections, discoverSections } from "../content/discover";
import { useMarketOfTheDay } from "../data/queries";
import { useFitCards } from "../hooks/useFitCards";
import "./bottomBarPages.css";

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
 */
export default function DiscoverPage({ markets, otherMarkets, liveMarketIds, settledMarketIds, marketsLoading, marketsError, onRetryMarkets, onOpenMarket, onVerify }: DiscoverPageProps) {
  useFitCards();
  const motd = useMarketOfTheDay().data ?? null;
  const sections = [
    ...discoverSections(markets),
    ...discoverOtherSections(otherMarkets, liveMarketIds, settledMarketIds, motd?.id ?? null),
  ];
  return (
    <section className="page-section bar-page" aria-labelledby="discover-title">
      <h1 id="discover-title" className="bar-page-title">Discover</h1>
      <p className="bar-page-lede">{marketsLoading ? "Every live market, by category." : `${markets.length} live ${markets.length === 1 ? "market" : "markets"}, by category.`}</p>
      {marketsLoading ? (
        <MarketGridSkeleton count={2} />
      ) : marketsError ? (
        <div className="bar-empty" role="status">
          Markets aren&apos;t available right now. <button className="text-action" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : sections.length === 0 ? (
        <p className="bar-empty" role="status">No live markets right now.</p>
      ) : sections.map((section) => (
        <section key={section.key} className="bar-section" aria-labelledby={`discover-${section.key}`}>
          <h2 id={`discover-${section.key}`} className="bar-section-title">{section.label} <span>{section.markets.length}</span></h2>
          {section.key === "sports"
            ? <HomeSportsMarkets markets={section.markets} onOpenMarket={onOpenMarket} />
            : <MarketCardRow markets={section.markets} listKey={`discover:${section.key}`} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
                onOpenMarket={onOpenMarket} onVerify={onVerify} ariaLabel={`${section.label} markets`} />}
        </section>
      ))}
    </section>
  );
}
