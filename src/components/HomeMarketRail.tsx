import { useHomeViewState } from "../ui/homeView";
import type { DisplayMarket } from "../pages/HomePage";
import MarketCardRow from "./MarketCardRow";
import { MarketGridSkeleton } from "./Skeletons";
import { HOME_RAIL_TABS, railMarkets, type HomeRailTab } from "../content/homeRail";
import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import PoolMatchCard from "./PoolMatchCard";
import { MatchCardSheet, useOpenMatchCards } from "../pages/MatchCardsPage";
import { matchCardsAbi } from "../contracts/matchCards";
import { cardsSwitchedOn, railCards, withoutReplaced } from "../utils/matchCardSport";

const EMPTY: Record<HomeRailTab, string> = {
  trending: "No market has a stake yet. The first prediction puts it here.",
  live: "No live markets right now.",
  disputed: "No disputed markets right now.",
  refunded: "No refunded markets right now.",
  settled: "No settled markets yet.",
};

/** Under Settled and Refunded (owner, 29 Dec 2026): finished markets don't stay on the site for long. */
const FINISHED_NOTE = "Settled and refunded markets leave these lists 7 days after they close. Their own pages stay open for 30 days, and winnings and refunds can still be claimed in Portfolio.";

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
  // Match cards (owner, 27 Dec 2026): a game shows and opens the same way here as in Sports. While cards are on, its old
  // single markets leave Trending and Live, and the cards take their place (Trending: cards with a stake).
  const cardQuery = useOpenMatchCards();
  const cardList = cardQuery.data;
  const cardsOn = cardsSwitchedOn(cardQuery);
  const openCards = cardList?.cards ?? [];
  const pots = useReadContracts({
    contracts: openCards.map((card) => ({
      address: card.contract as Address, abi: matchCardsAbi, functionName: "getCard" as const, args: [BigInt(card.cardId ?? "0")] as const, chainId: card.chainId,
    })),
    query: { enabled: openCards.length > 0 && tab === "trending", refetchInterval: 60_000 },
  });
  const staked = (card: (typeof openCards)[number]) => {
    const index = openCards.indexOf(card);
    const read = pots.data?.[index];
    return Boolean(card.cardId) && read?.status === "success" && (read.result as { totalStaked: bigint }).totalStaked > 0n;
  };
  const shownCards = railCards(tab, openCards, staked);
  const [openCardId, setOpenCardId] = useHomeViewState<string | null>("rail-match-card", null);
  const openCard = openCardId ? openCards.find((card) => card.id === openCardId) ?? null : null;
  const liveTab = tab === "trending" || tab === "live";
  const shown = liveTab
    ? withoutReplaced(railMarkets(markets, tab, liveMarketIds, settledMarketIds), cardsOn)
    : railMarkets(markets, tab, liveMarketIds, settledMarketIds);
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
      {(tab === "settled" || tab === "refunded") && <p className="home-rail-note">{FINISHED_NOTE}</p>}
      {marketsLoading ? (
        <MarketGridSkeleton count={1} />
      ) : marketsError ? (
        <div className="featured-market-placeholder" role="status">
          <strong>Markets aren&apos;t available right now.</strong>
          <button className="text-action" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : shown.length === 0 && shownCards.length === 0 ? (
        <div className="featured-market-placeholder" role="status"><strong>{EMPTY[tab]}</strong></div>
      ) : (
        <MarketCardRow markets={shown} listKey={`rail:${tab}`} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
          onOpenMarket={onOpenMarket} onVerify={onVerify} autoScroll={tab === "trending"} ariaLabel={`${HOME_RAIL_TABS.find(([key]) => key === tab)?.[1]} markets`}
          leading={shownCards.map((card) => <PoolMatchCard key={`card-${card.id}`} card={card} onOpen={() => setOpenCardId(card.id)} />)} />
      )}
      {openCard && <MatchCardSheet card={openCard} onClose={() => setOpenCardId(null)} />}
    </section>
  );
}
