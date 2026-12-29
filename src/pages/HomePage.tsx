import { useEffect, useRef, useState } from "react";
import { useDashboardStats } from "../data/queries";
import { MarketGridSkeleton } from "../components/Skeletons";
import "./sitePages.css";
import "./homeCategories.css";
import { FINTECH_SUBCATEGORY_KEY, FX_RATE_SUBCATEGORY_KEY, HOME_CATEGORIES, defaultSubcategoryKey, homeStartFromSearch, isFxRateMarket, isOlderMarket, isStablecoinAppMarket, marketsInHomeCategory, soccerCompetitionTabs, type HomeCategory, type HomeSubcategory } from "../content/homeCategories";
import { ConnectAiLine } from "../components/NetworkStatusLine";
import HomeSportsMarkets from "../components/HomeSportsMarkets";
import { useOpenMatchCards } from "./MatchCardsPage";
import { cardsSwitchedOn, cardAsMarket, replacedByCards, sportTabOfCard } from "../utils/matchCardSport";
import { isRangeLevel } from "../content/discover";
import HomeMarketRail from "../components/HomeMarketRail";
import MarketCardRow from "../components/MarketCardRow";
import { useFitCards } from "../hooks/useFitCards";
import { useScrollEdges } from "../hooks/useScrollEdges";
import { QuickRoundsOnAssetChain } from "../components/QuickRoundsPanel";
import RangeMarketsSection from "../components/RangeMarketsSection";
import { NETWORK } from "../config/network";
import { comingBackToCard, useHomeViewState } from "../ui/homeView";
import { ArrowRight, Lightbulb } from "lucide-react";

export type DisplayResolutionRule = {
  sourceId: string;
  metric: string;
  comparison: "ABOVE" | "AT_LEAST" | "BELOW" | "EQUALS";
  targetValue: number;
  currency?: string;
  observationTime: string;
  description: string;
  query?: {
    coinId?: string;
    country?: string;
    search?: string;
    protocol?: string;
    date?: string;
    league?: number;
    season?: number;
  };
};

export type DisplayMarket = {
  id: string;
  question: string;
  description: string;
  category: "Digital Assets" | "Sports" | "Economics" | "RWA" | "Regional";
  sport?: "football" | "basketball" | "tennis" | "american-football" | "hockey" | "cricket" | "mma" | "rugby" | "formula-1";
  closesAt: string;
  resolvesAt: string;
  status: string;
  onchainLifecycleStatus?: string | null;
  symbol: string;
  label: string;
  endDate: string;
  resolutionRule?: DisplayResolutionRule;
  onchainMarketId?: string | null;
  onchainTxHash?: string | null;
  onchainManagerAddress?: string | null;
  onchainChainId?: number | null;
  participantCount?: number | null;
  totalStaked?: string | null;
  /** Share of the pool on YES, 0–100, when anything is staked. */
  oddsYes?: number | null;
  assetIdentity?: { name: string; logoUrl: string } | null;
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
  /** Who made the market: AUTOMATED (the platform) or MANUAL (a person's proposal). Community leaves AUTOMATED out. */
  origin?: "MANUAL" | "AUTOMATED" | null;
  /** Pinned by the owner as a headline market (shown in Discover's Headline markets row). */
  headlineAt?: string | null;
  /** Deep audit D1: a player could move this market's number, so it carries a label and stake caps. */
  influence?: import("../utils/marketInfluence").MarketInfluence | null;
  /** When a final market was decided (ms); settled markets leave the site 30 days later. */
  decidedAt?: number | null;
};

type HomePageProps = {
  /** Live markets, most active first: what "All markets" shows under each category. */
  markets: DisplayMarket[];
  /** Every market with its on-chain status, most active first: the top row's Trending, Live, Disputed, Refunded, Settled. */
  railMarkets: DisplayMarket[];
  liveMarketIds: Set<string>;
  marketsLoading: boolean;
  marketsError: string;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  /** Mainnet: the "Connect your AI" row, at the top of Home. */
  onOpenAgents?: () => void;
  /** For Crypto > Range (FX range sets go to Economics > FX rate). */
  rangeMarkets: DisplayMarket[];
  settledMarketIds: Set<string>;
  marketOutcomes: Map<string, number>;
  onVerify: (market: DisplayMarket) => void;
  onRetryMarkets: () => void;
  /** Opens the proposal form, from the "Propose a market" box under All markets. */
  onPropose?: () => void;
};

/**
 * A category's subcategories (owner, 22 Dec 2026), a second row under the categories. There is no "All" tab: one tab is
 * always picked, so a second tap on it keeps it.
 */
function HomeSubcategoryStrip({ category, tabs, active, onSelect }: { category: HomeCategory; tabs: HomeSubcategory[]; active: string | null; onSelect: (key: string) => void }) {
  const [rowRef, edges] = useScrollEdges<HTMLElement>(tabs.length);
  if (tabs.length === 0) return null;
  return (
    <nav ref={rowRef} className={`home-category-strip home-subcategory-strip home-subcategory-strip--${category.key} ${edges}`} aria-label={`${category.label} subcategories`}>
      {tabs.map((sub) => (
        <button
          key={sub.key}
          type="button"
          className={`home-subcategory${sub.icon ? " has-icon" : ""}${sub.key === active ? " is-on" : ""}`}
          aria-pressed={sub.key === active}
          onClick={(event) => {
            onSelect(sub.key);
            event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
          }}
        >
          {sub.icon && <img className="home-subcategory-icon" src={sub.icon} alt="" width="22" height="22" />}
          {sub.label}
          {sub.soon && <span className="home-subcategory-soon">Soon</span>}
        </button>
      ))}
    </nav>
  );
}

/** The category row (owner, 22 Dec 2026): one line that scrolls sideways; a tap shows that category's live markets. */
function HomeCategoryStrip({ active, onSelect }: { active: HomeCategory["key"]; onSelect: (key: HomeCategory["key"]) => void }) {
  const [rowRef, edges] = useScrollEdges<HTMLElement>();
  return (
    <nav ref={rowRef} className={`home-category-strip ${edges}`} aria-label="Market categories">
      {HOME_CATEGORIES.map((category) => (
        <button
          key={category.key}
          type="button"
          className={category.key === active ? "home-category is-on" : "home-category"}
          aria-pressed={category.key === active}
          onClick={(event) => {
            onSelect(category.key);
            event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
          }}
        >
          {category.label}
        </button>
      ))}
    </nav>
  );
}


/** "Propose a market" right after All markets (owner, 22 Dec 2026): one slim line that opens the proposal form. */
function HomeProposeMarket({ onPropose }: { onPropose: () => void }) {
  return (
    <section className="home-propose" aria-labelledby="home-propose-title">
      <span className="home-propose-icon" aria-hidden="true"><Lightbulb size={20} /></span>
      <div className="home-propose-text">
        <h2 id="home-propose-title">Propose a market</h2>
        <p>Have a question the crowd should predict? Send it in with its rules and a source. It's reviewed before it goes live.</p>
      </div>
      <button type="button" className="home-propose-button" onClick={onPropose}>
        Propose a market <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}

function formatCount(value: number | null | undefined): string {
  return value === undefined || value === null ? "—" : value.toLocaleString();
}

function formatVolume(value: string | number | null | undefined): string {
  if (value === undefined || value === null || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return `$${amount.toLocaleString(undefined, { maximumFractionDigits: amount >= 1 ? 0 : 2 })}`;
}

/**
 * Platform statistics as one slim strip under "Propose a market" (owner, 22 Dec 2026), in place of the five-card
 * section: labelled figures side by side on phones and computers. A phone too narrow for all of them swipes the
 * strip sideways; it never wraps. Hidden when the figures can't be loaded. The total number of markets is left out
 * (owner, 29 Dec 2026): finished markets leave the site after 7 days, and Settled already shows that markets settle.
 */
function HomeStatsStrip() {
  // Cached and saved between visits: the numbers show at once and update quietly.
  const statsQuery = useDashboardStats();
  const stats = statsQuery.data ?? null;
  if (stats === null && statsQuery.isError) return null;
  const items = [
    { label: "Total users", value: stats ? formatCount(stats.totalUsers) : "—" },
    { label: "24h volume", value: stats ? formatVolume(stats.tradingVolume24h) : "—" },
    { label: "Settled", value: stats ? formatCount(stats.totalSettled) : "—" },
    { label: "Total volume", value: stats ? formatVolume(stats.totalTradingVolume) : "—" },
  ];
  return (
    <section className="home-stats-strip" aria-label="Platform statistics">
      {items.map(({ label, value }) => (
        <div className="home-stat" key={label}>
          <span className="home-stat-label">{label}</span>
          <strong className="home-stat-value">{value}</strong>
        </div>
      ))}
    </section>
  );
}

export default function HomePage({
  markets,
  railMarkets,
  liveMarketIds,
  marketsLoading,
  marketsError,
  onOpenMarket,
  onOpenAgents,
  rangeMarkets,
  settledMarketIds,
  marketOutcomes,
  onVerify,
  onRetryMarkets,
  onPropose,
}: HomePageProps) {
  // "All markets" opens on Crypto's first tab, Quick Rounds (owner, 22 Dec 2026: no "All" tab; Live left the category
  // row for the top row's Live tab). An old Markets link (/markets/range-markets) opens Crypto > Range.
  const [start] = useState(() => homeStartFromSearch(typeof window === "undefined" ? "" : window.location.search));
  // Back from a market lands on the same tabs, so the remembered card is found again (owner, 25 Dec 2026).
  const [comingBack] = useState(comingBackToCard);
  const [categoryKey, setCategoryKey] = useHomeViewState<HomeCategory["key"]>("category", start.categoryKey);
  const [subKey, setSubKey] = useHomeViewState<string | null>("sub", start.subKey);
  // Sports > Soccer > competition (owner, 24 Dec 2026).
  const [competitionKey, setCompetitionKey] = useHomeViewState<string | null>("competition", null);
  const allMarketsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (start.fromLink && !comingBack) allMarketsRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }, [start.fromLink, comingBack]);
  const category = HOME_CATEGORIES.find((item) => item.key === categoryKey) ?? HOME_CATEGORIES[0];
  // There is no All tab, so an unknown tab falls back to the first. Markets that fit no tab (older coin markets) are on
  // Discover's other side instead.
  const tabs: HomeSubcategory[] = category.subcategories;
  const sub = (subKey ? tabs.find((item) => item.key === subKey) : undefined) ?? tabs[0] ?? null;
  const liveInCategory = marketsInHomeCategory(markets, categoryKey, sub?.key);
  // RWA > Fintech (owner, 22 Dec 2026): the AfriFlux stablecoin app markets, also while they wait for a result, since
  // they are weekly and spend days closed between rounds.
  const waitingFintech = sub?.key === FINTECH_SUBCATEGORY_KEY
    ? railMarkets.filter((market) => isStablecoinAppMarket(market) && !liveMarketIds.has(market.id) && !settledMarketIds.has(market.id)
      && ["OPEN", "CLOSED"].includes((market.onchainLifecycleStatus ?? "").toUpperCase()))
    : [];
  // Match cards (owner, 26 Dec 2026): each card sits under its own sport tab, and a soccer card under its competition.
  const cardQuery = useOpenMatchCards(category.key === "sports");
  const cardList = cardQuery.data;
  const openCards = cardList?.cards ?? [];
  // While match cards are on, the old single game markets don't show in Sports at all (owner, 27 Dec 2026).
  const hideReplaced = category.key === "sports" && cardsSwitchedOn(cardQuery);
  // Range levels show only as their set, under Range and FX rate (owner's rule, 11 Dec 2026), never one by one here.
  const categoryMarkets = [...liveInCategory, ...waitingFintech.filter((market) => !liveInCategory.includes(market))]
    .filter((market) => !(hideReplaced && replacedByCards(market)) && !isRangeLevel(market));
  const tabCards = category.key === "sports" ? openCards.filter((card) => sportTabOfCard(card) === sub?.key) : [];
  // Sports > Soccer: a tab for each competition with live markets or cards; the first is shown until another is picked.
  const competitionTabs = category.key === "sports" && sub?.key === "soccer" ? soccerCompetitionTabs([...categoryMarkets, ...tabCards.map(cardAsMarket)]) : [];
  const competition = (competitionKey ? competitionTabs.find((item) => item.key === competitionKey) : undefined) ?? competitionTabs[0] ?? null;
  const inCategory = competition?.matches ? categoryMarkets.filter((market) => competition.matches!(market)) : categoryMarkets;
  const cardsHere = competition?.matches ? tabCards.filter((card) => competition.matches!(cardAsMarket(card))) : tabCards;
  // Older markets (no Home tab carries them) wait on Discover's other side until they settle, so Home's top row leaves
  // them out too, whatever their state (owner, 22 Dec 2026).
  const homeRailMarkets = railMarkets.filter((market) => !isOlderMarket(market));
  const placeLabel = sub ? `${category.label} ${sub.label}` : category.label;
  // Exchange-rate range sets show under Economics > FX rate (owner, 22 Dec 2026), the rest under Crypto > Range.
  const fxRangeMarkets = rangeMarkets.filter(isFxRateMarket);
  const showFxRange = sub?.key === FX_RATE_SUBCATEGORY_KEY && fxRangeMarkets.length > 0;
  // Every card on Home is fitted to its size.
  useFitCards();

  return (
    <>
      {/* Mainnet only: the wallet's chain and "Connect your AI". Testnet starts with the top row, under the header. */}
      {onOpenAgents && <ConnectAiLine onOpen={onOpenAgents} />}
      <HomeMarketRail markets={homeRailMarkets} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
        marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onOpenMarket={onOpenMarket} onVerify={onVerify} />

      <section className="home-all-markets" aria-labelledby="home-all-markets-title" ref={allMarketsRef}>
        <h2 id="home-all-markets-title" className="home-all-markets-title">All markets</h2>
        <HomeCategoryStrip active={categoryKey} onSelect={(key) => { setCategoryKey(key); setSubKey(defaultSubcategoryKey(key, markets)); }} />
        <HomeSubcategoryStrip category={category} tabs={tabs} active={sub?.key ?? null} onSelect={(key) => { setSubKey(key); setCompetitionKey(null); }} />
        {competitionTabs.length > 0 && (
          <HomeSubcategoryStrip category={{ ...category, label: "Soccer" }} tabs={competitionTabs} active={competition?.key ?? null} onSelect={setCompetitionKey} />
        )}

        {sub?.view === "quick-rounds" ? (
          <section className="home-sub-view" aria-label="Quick Rounds">
            {NETWORK.quickRoundsAddress
              ? <QuickRoundsOnAssetChain />
              : <div className="featured-market-placeholder" role="status"><strong>Quick Rounds aren&apos;t open on this network yet.</strong></div>}
          </section>
        ) : sub?.view === "range" ? (
          <section className="home-sub-view" aria-label="Range markets">
            <RangeMarketsSection rangeMarkets={rangeMarkets.filter((market) => !isFxRateMarket(market))} settledMarketIds={settledMarketIds} marketOutcomes={marketOutcomes}
              marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onVerify={onVerify} onOpenMarket={onOpenMarket} />
          </section>
        ) : marketsLoading ? (
          <MarketGridSkeleton count={1} />
        ) : marketsError ? (
          <div className="featured-market-placeholder" role="status">Markets aren&apos;t available right now. Please check back in a moment.</div>
        ) : inCategory.length === 0 && !showFxRange && cardsHere.length === 0 ? (
          <div className="featured-market-placeholder" role="status"><strong>{sub?.soon ?? `No live ${placeLabel} markets right now.`}</strong></div>
        ) : category.key === "sports" ? (
          // Sports markets live here (owner, 22 Dec 2026): each match as one card.
          <HomeSportsMarkets markets={inCategory} cards={cardsHere} onOpenMarket={onOpenMarket} />
        ) : (
          <>
            {inCategory.length > 0 && (
              <MarketCardRow markets={inCategory} listKey={`category:${categoryKey}:${sub?.key ?? ""}`} liveMarketIds={liveMarketIds}
                settledMarketIds={settledMarketIds} onOpenMarket={onOpenMarket} onVerify={onVerify} ariaLabel={`${placeLabel} markets`} />
            )}
            {showFxRange && (
              <section className="home-sub-view" aria-label="FX rate range markets">
                <RangeMarketsSection rangeMarkets={fxRangeMarkets} settledMarketIds={settledMarketIds} marketOutcomes={marketOutcomes}
                  marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onVerify={onVerify} onOpenMarket={onOpenMarket} />
              </section>
            )}
          </>
        )}
      </section>

      {onPropose && <HomeProposeMarket onPropose={onPropose} />}

      <HomeStatsStrip />
    </>
  );
}
