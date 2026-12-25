import { useHomeViewState } from "../ui/homeView";
import type { DisplayMarket } from "../pages/HomePage";
import MarketCardRow from "./MarketCardRow";
import { MarketGridSkeleton } from "./Skeletons";
import { HOME_RAIL_TABS, railMarkets, type HomeRailTab } from "../content/homeRail";

const EMPTY: Record<HomeRailTab, string> = {
  trending: "No market has a stake yet. The first prediction puts it here.",
  live: "No live markets right now.",
  disputed: "No disputed markets right now.",
  refunded: "No refunded markets right now.",
  settled: "No settled markets yet.",
};

type HomeMarketRailProps = {
  markets: DisplayMarket[];
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  marketsLoading: boolean;
  marketsError: string;
  onRetryMarkets: () => void;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  onVerify: (market: DisplayMarket) => void;
};

/**
 * The top of Home (owner, 22 Dec 2026), in place of "What would you back?": tabs Trending, Live, Disputed, Refunded and
 * Settled over one row of normal market cards. Home always opens on Trending, which moves by itself; the other tabs
 * stay still and swipe left and right.
 */
export default function HomeMarketRail({ markets, liveMarketIds, settledMarketIds, marketsLoading, marketsError, onRetryMarkets, onOpenMarket, onVerify }: HomeMarketRailProps) {
  // Every visit to Home lands on Trending, except coming back from a market opened here (owner, 25 Dec 2026).
  const [tab, setTab] = useHomeViewState<HomeRailTab>("rail", "trending");
  const shown = railMarkets(markets, tab, liveMarketIds, settledMarketIds);
  return (
    <section className="home-rail" aria-label="Markets by status">
      <div className="home-rail-tabs" role="tablist" aria-label="Market status">
        {HOME_RAIL_TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? "home-rail-tab is-on" : "home-rail-tab"}
            onClick={() => setTab(key)}>
            {key === "trending" && <span className="home-rail-trending-dot" aria-hidden="true" />}
            {key === "live" && <span className="home-rail-trending-dot is-live" aria-hidden="true" />}
            {label}
          </button>
        ))}
      </div>
      {marketsLoading ? (
        <MarketGridSkeleton count={1} />
      ) : marketsError ? (
        <div className="featured-market-placeholder" role="status">
          <strong>Markets aren&apos;t available right now.</strong>
          <button className="text-action" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="featured-market-placeholder" role="status"><strong>{EMPTY[tab]}</strong></div>
      ) : (
        <MarketCardRow markets={shown} listKey={`rail:${tab}`} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
          onOpenMarket={onOpenMarket} onVerify={onVerify} autoScroll={tab === "trending"} ariaLabel={`${HOME_RAIL_TABS.find(([key]) => key === tab)?.[1]} markets`} />
      )}
    </section>
  );
}
