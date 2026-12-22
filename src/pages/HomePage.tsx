import { useEffect, useRef, useState } from "react";
import { useDashboardStats } from "../data/queries";
import { MarketGridSkeleton, ValueSkeleton } from "../components/Skeletons";
import "./sitePages.css";
import "./homeCategories.css";
import { ALL_SUBCATEGORY_KEY, HOME_CATEGORIES, defaultSubcategoryKey, homeStartFromSearch, marketsInHomeCategory, type HomeCategory } from "../content/homeCategories";
import { ConnectAiLine } from "../components/NetworkStatusLine";
import HomeSportsMarkets from "../components/HomeSportsMarkets";
import HomeMarketRail from "../components/HomeMarketRail";
import MarketCardRow from "../components/MarketCardRow";
import { useFitCards } from "../hooks/useFitCards";
import { QuickRoundsOnAssetChain } from "../components/QuickRoundsPanel";
import RangeMarketsSection from "../components/RangeMarketsSection";
import { NETWORK } from "../config/network";
import {
  Activity,
  CircleCheckBig,
  LayoutGrid,
  TrendingUp,
  Users,
} from "lucide-react";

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
  /** For Crypto > Range Markets. */
  rangeMarkets: DisplayMarket[];
  settledMarketIds: Set<string>;
  marketOutcomes: Map<string, number>;
  onVerify: (market: DisplayMarket) => void;
  onRetryMarkets: () => void;
};

/** A category's subcategories (owner, 22 Dec 2026), a second row under the categories. A second tap clears it. */
function HomeSubcategoryStrip({ category, active, onSelect }: { category: HomeCategory; active: string | null; onSelect: (key: string | null) => void }) {
  if (category.subcategories.length === 0) return null;
  return (
    <nav className="home-category-strip home-subcategory-strip" aria-label={`${category.label} subcategories`}>
      {category.subcategories.map((sub) => (
        <button
          key={sub.key}
          type="button"
          className={`home-subcategory${sub.icon ? " has-icon" : ""}${sub.key === active ? " is-on" : ""}`}
          aria-pressed={sub.key === active}
          onClick={(event) => {
            // Tapping the picked tab again goes back to All (or to no tab where there is no All).
            onSelect(sub.key === active ? defaultSubcategoryKey(category.key) : sub.key);
            event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
          }}
        >
          {sub.icon && <img className="home-subcategory-icon" src={sub.icon} alt="" width="22" height="22" />}
          {sub.label}
        </button>
      ))}
    </nav>
  );
}

/** The category row (owner, 22 Dec 2026): one line that scrolls sideways; a tap shows that category's live markets. */
function HomeCategoryStrip({ active, onSelect }: { active: HomeCategory["key"]; onSelect: (key: HomeCategory["key"]) => void }) {
  return (
    <nav className="home-category-strip" aria-label="Market categories">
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


function formatCount(value: number | null | undefined) {
  return value === undefined || value === null ? "—" : value.toLocaleString();
}

function formatVolume(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `$ ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
    : String(value);
}

function DashboardOverview() {
  // Cached and saved between visits: the numbers show at once and update quietly.
  const statsQuery = useDashboardStats();
  const stats = statsQuery.data ?? null;
  const loading = stats === null && !statsQuery.isError;
  const unavailable = stats === null && statsQuery.isError;

  const items = [
    { label: "Total Users", value: stats ? formatCount(stats.totalUsers) : "—", icon: Users },
    { label: "24h Volume", value: stats ? formatVolume(stats.tradingVolume24h) : "—", icon: Activity },
    { label: "Markets", value: stats ? formatCount(stats.totalMarkets) : "—", icon: LayoutGrid },
    { label: "Settled", value: stats ? formatCount(stats.totalSettled) : "—", icon: CircleCheckBig },
    { label: "Total Volume", value: stats ? formatVolume(stats.totalTradingVolume) : "—", icon: TrendingUp },
  ];

  return (
    <section className="dashboard-overview" aria-labelledby="dashboard-overview-title">
      <div className="section-heading dashboard-overview-heading">
        <div>
          <span className="eyebrow">ASSET ORACLE AT A GLANCE</span>
          <h2 id="dashboard-overview-title">Platform statistics</h2>
        </div>
      </div>
      <div className="dashboard-stats-grid">
        {items.map(({ label, value, icon: Icon }) => (
          <article className="dashboard-stat-card" key={label}>
            <span className="dashboard-stat-icon"><Icon size={19} aria-hidden="true" /></span>
            <span className="dashboard-stat-label">{label}</span>
            <strong>{loading ? <ValueSkeleton /> : value}</strong>
          </article>
        ))}
      </div>
      {unavailable && (
        <p className="dashboard-stats-note" role="status">
          Live statistics are unavailable right now.
        </p>
      )}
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
}: HomePageProps) {
  // "All markets" opens on Crypto > All (owner, 22 Dec 2026: Live left the category row for the top row's Live tab).
  // An old Markets link (/markets/quick-rounds, /markets/range-markets) opens Crypto > Quick Rounds or Range Markets.
  const [start] = useState(() => homeStartFromSearch(typeof window === "undefined" ? "" : window.location.search));
  const [categoryKey, setCategoryKey] = useState<HomeCategory["key"]>(start.categoryKey);
  const [subKey, setSubKey] = useState<string | null>(start.subKey);
  const allMarketsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (start.fromLink) allMarketsRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }, [start.fromLink]);
  const category = HOME_CATEGORIES.find((item) => item.key === categoryKey) ?? HOME_CATEGORIES[0];
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) ?? null : null;
  const inCategory = marketsInHomeCategory(markets, categoryKey, sub?.key);
  const placeLabel = sub && sub.key !== ALL_SUBCATEGORY_KEY ? `${category.label} ${sub.label}` : category.label;
  // Every card on Home is fitted to its size.
  useFitCards();

  return (
    <>
      {/* Mainnet only: the wallet's chain and "Connect your AI". Testnet starts with the top row, under the header. */}
      {onOpenAgents && <ConnectAiLine onOpen={onOpenAgents} />}
      <HomeMarketRail markets={railMarkets} liveMarketIds={liveMarketIds} settledMarketIds={settledMarketIds}
        marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onOpenMarket={onOpenMarket} onVerify={onVerify} />

      <section className="home-all-markets" aria-labelledby="home-all-markets-title" ref={allMarketsRef}>
        <h2 id="home-all-markets-title" className="home-all-markets-title">All markets</h2>
        <HomeCategoryStrip active={categoryKey} onSelect={(key) => { setCategoryKey(key); setSubKey(defaultSubcategoryKey(key)); }} />
        <HomeSubcategoryStrip category={category} active={sub?.key ?? null} onSelect={setSubKey} />

        {sub?.view === "quick-rounds" ? (
          <section className="home-sub-view" aria-label="Quick Rounds">
            {NETWORK.quickRoundsAddress
              ? <QuickRoundsOnAssetChain />
              : <div className="featured-market-placeholder" role="status"><strong>Quick Rounds aren&apos;t open on this network yet.</strong></div>}
          </section>
        ) : sub?.view === "range" ? (
          <section className="home-sub-view" aria-label="Range markets">
            <RangeMarketsSection rangeMarkets={rangeMarkets} settledMarketIds={settledMarketIds} marketOutcomes={marketOutcomes}
              marketsLoading={marketsLoading} marketsError={marketsError} onRetryMarkets={onRetryMarkets} onVerify={onVerify} onOpenMarket={onOpenMarket} />
          </section>
        ) : marketsLoading ? (
          <MarketGridSkeleton count={1} />
        ) : marketsError ? (
          <div className="featured-market-placeholder" role="status">Markets aren&apos;t available right now. Please check back in a moment.</div>
        ) : inCategory.length === 0 ? (
          <div className="featured-market-placeholder" role="status"><strong>{`No live ${placeLabel} markets right now.`}</strong></div>
        ) : category.key === "sports" ? (
          // Sports markets live here (owner, 22 Dec 2026): each match as one card.
          <HomeSportsMarkets markets={inCategory} onOpenMarket={onOpenMarket} />
        ) : (
          <MarketCardRow markets={inCategory} listKey={`category:${categoryKey}:${sub?.key ?? ""}`} liveMarketIds={liveMarketIds}
            settledMarketIds={settledMarketIds} onOpenMarket={onOpenMarket} onVerify={onVerify} ariaLabel={`${placeLabel} markets`} />
        )}
      </section>

      <DashboardOverview />
    </>
  );
}
