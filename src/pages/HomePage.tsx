import { useEffect, useState } from "react";
import { useDashboardStats } from "../data/queries";
import { MarketGridSkeleton, ValueSkeleton } from "../components/Skeletons";
import "./sitePages.css";
import "./homeCategories.css";
import { ALL_SUBCATEGORY_KEY, HOME_CATEGORIES, defaultSubcategoryKey, marketsInHomeCategory, type HomeCategory } from "../content/homeCategories";
import { ConnectAiLine } from "../components/NetworkStatusLine";
import HomeSportsMarkets from "../components/HomeSportsMarkets";
import { QuickRoundsOnAssetChain } from "../components/QuickRoundsPanel";
import { RangeMarketsSection } from "./MarketsPage";
import { NETWORK } from "../config/network";
import {
  Activity,
  ArrowUpRight,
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
  /** Pinned by the owner as a headline market (shown first on the Markets page). */
  headlineAt?: string | null;
  /** Deep audit D1: a player could move this market's number, so it carries a label and stake caps. */
  influence?: import("../utils/marketInfluence").MarketInfluence | null;
  /** When a final market was decided (ms); settled markets leave the site 30 days later. */
  decidedAt?: number | null;
};

type HomePageProps = {
  markets: DisplayMarket[];
  marketsLoading: boolean;
  marketsError: string;
  onExploreMarkets: () => void;
  onOpenMarket: (market: DisplayMarket) => void;
  /** Mainnet: the "Connect your AI" row, under the category row. */
  onOpenAgents?: () => void;
  /** For Crypto > Range Markets, shown as on the Markets page. */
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
          {category.key === "live" && <span className="home-category-live-dot" aria-hidden="true" />}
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

function MarketSpotlight({ markets, onOpenMarket }: { markets: DisplayMarket[]; onOpenMarket: (market: DisplayMarket) => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeMarket = markets[activeIndex % markets.length];

  useEffect(() => {
    setActiveIndex((current) => current % Math.max(markets.length, 1));
  }, [markets.length]);

  useEffect(() => {
    if (paused || markets.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActiveIndex((current) => (current + 1) % markets.length), 6500);
    return () => window.clearInterval(timer);
  }, [markets.length, paused]);

  if (!activeMarket) return null;

  return (
    <div className="market-spotlight" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
    }}>
      <button className="market-spotlight-card" type="button" onClick={() => onOpenMarket(activeMarket)} aria-label={`Open featured market: ${activeMarket.question}`}>
        <span className="market-spotlight-orbit market-spotlight-orbit-one" aria-hidden="true" />
        <span className="market-spotlight-orbit market-spotlight-orbit-two" aria-hidden="true" />
        <span className="market-spotlight-topline"><span className="market-spotlight-live-dot" /> LIVE NOW <span className="market-spotlight-divider">/</span> {activeMarket.category}</span>
        <span className="market-spotlight-kicker">THE QUESTION</span>
        <strong className="market-spotlight-question">{activeMarket.question}</strong>
        <span className="market-spotlight-description">{activeMarket.description || "Review the market's resolution criteria before making your prediction."}</span>
        <span className="market-spotlight-bottom"><span>Review market &amp; predict</span><span className="market-spotlight-arrow"><ArrowUpRight size={19} /></span></span>
      </button>
      <div className="market-spotlight-controls" aria-label="Choose featured market">
        <span className="market-spotlight-count">{String(activeIndex + 1).padStart(2, "0")} <span>/</span> {String(markets.length).padStart(2, "0")}</span>
        <div className="market-spotlight-dots">
          {markets.map((market, index) => (
            <button key={market.id} type="button" className={index === activeIndex ? "market-spotlight-dot is-active" : "market-spotlight-dot"} aria-label={`Show featured market ${index + 1}: ${market.question}`} aria-pressed={index === activeIndex} onClick={() => setActiveIndex(index)} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage({
  markets,
  marketsLoading,
  marketsError,
  onExploreMarkets,
  onOpenMarket,
  onOpenAgents,
  rangeMarkets,
  settledMarketIds,
  marketOutcomes,
  onVerify,
  onRetryMarkets,
}: HomePageProps) {
  const [categoryKey, setCategoryKey] = useState<HomeCategory["key"]>("live");
  const [subKey, setSubKey] = useState<string | null>(null);
  const category = HOME_CATEGORIES.find((item) => item.key === categoryKey) ?? HOME_CATEGORIES[0];
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) ?? null : null;
  const inCategory = marketsInHomeCategory(markets, categoryKey, sub?.key);
  const placeLabel = sub && sub.key !== ALL_SUBCATEGORY_KEY ? `${category.label} ${sub.label}` : category.label;
  const liveNow = inCategory.filter((market) => market.status.toLowerCase() === "open" || market.status.toLowerCase() === "live");
  const spotlightMarkets = (liveNow.length ? liveNow : inCategory).slice(0, 5);

  return (
    <>
      {/* Mainnet only: the wallet's chain and "Connect your AI", above the categories. */}
      {onOpenAgents && <ConnectAiLine onOpen={onOpenAgents} />}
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
      ) : (
        <section className="featured-markets market-spotlight-section" aria-labelledby="featured-markets-title">
          <div className="featured-markets-heading">
            <div>
              <span className="eyebrow">LIVE NOW</span>
              <h2 id="featured-markets-title">What would you back?</h2>
            </div>
            <button className="text-action" type="button" onClick={onExploreMarkets}>All markets <ArrowUpRight size={15} /></button>
          </div>
          {marketsLoading ? (
            <MarketGridSkeleton count={1} />
          ) : marketsError ? (
            <div className="featured-market-placeholder" role="status">Markets aren&apos;t available right now. Please check back in a moment.</div>
          ) : inCategory.length === 0 ? (
            <div className="featured-market-placeholder" role="status">
              <span className="featured-market-orbit" aria-hidden="true">◎</span>
              <strong>{category.key === "live" ? "No live markets right now." : `No live ${placeLabel} markets right now.`}</strong>
              {category.key !== "sports" && <button className="text-action" type="button" onClick={onExploreMarkets}>Browse markets <ArrowUpRight size={15} /></button>}
            </div>
          ) : category.key === "sports" ? (
            // Sports markets live here, not on the Markets page (owner, 22 Dec 2026): every match, not a spotlight.
            <HomeSportsMarkets markets={inCategory} onOpenMarket={onOpenMarket} />
          ) : (
            <MarketSpotlight key={`${categoryKey}:${sub?.key ?? ""}`} markets={spotlightMarkets} onOpenMarket={onOpenMarket} />
          )}
        </section>
      )}

      <DashboardOverview />
    </>
  );
}
