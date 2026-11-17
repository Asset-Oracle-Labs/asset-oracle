import { useEffect, useState } from "react";
import "./sitePages.css";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  ShieldCheck,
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
  category: "Crypto" | "Sports" | "Economics" | "RWA" | "Regional";
  sport?: "football" | "basketball" | "tennis";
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
  assetIdentity?: { name: string; logoUrl: string } | null;
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
};

type DashboardStats = {
  totalUsers: number | null;
  tradingVolume24h: string | number | null;
  totalMarkets: number | null;
  totalSettled: number | null;
  totalTradingVolume: string | number | null;
};

let dashboardStatsCache: DashboardStats | null = null;
let dashboardStatsFetchedAt = 0;

type HomePageProps = {
  markets: DisplayMarket[];
  marketsLoading: boolean;
  marketsError: string;
  onExploreMarkets: () => void;
  onOpenMarket: (market: DisplayMarket) => void;
  onOpenReferrals: () => void;
  onOpenDevelopers: () => void;
};


const MOTION_PHRASES = ["make evidence traceable.", "bring clarity to outcomes.", "connect real-world data.", "put verification first."];
const PHRASE_SECONDS = 5;
const phraseClockStart = Date.now();

/** Which phrase is showing now: one after another, then round again from the first. */
function currentPhraseIndex(count: number) {
  return Math.floor((Date.now() - phraseClockStart) / (PHRASE_SECONDS * 1000)) % count;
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
  const [stats, setStats] = useState<DashboardStats | null>(() => dashboardStatsCache);
  const [loading, setLoading] = useState(() => dashboardStatsCache === null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (dashboardStatsCache && Date.now() - dashboardStatsFetchedAt < 60_000) return;
    const controller = new AbortController();

    async function loadStats() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/stats/dashboard`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Dashboard statistics are unavailable.");
        const data = await response.json();
        const nextStats: DashboardStats = {
          totalUsers: data.totalUsers !== null && data.totalUsers !== undefined && Number.isFinite(Number(data.totalUsers)) ? Number(data.totalUsers) : null,
          tradingVolume24h: data.tradingVolume24h ?? null,
          totalMarkets: data.totalMarkets !== null && data.totalMarkets !== undefined && Number.isFinite(Number(data.totalMarkets)) ? Number(data.totalMarkets) : null,
          totalSettled: data.totalSettled !== null && data.totalSettled !== undefined && Number.isFinite(Number(data.totalSettled)) ? Number(data.totalSettled) : null,
          totalTradingVolume: data.totalTradingVolume ?? null,
        };
        dashboardStatsCache = nextStats;
        dashboardStatsFetchedAt = Date.now();
        setStats(nextStats);
      } catch (error) {
        if (!controller.signal.aborted && !dashboardStatsCache) setUnavailable(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadStats();
    return () => controller.abort();
  }, []);

  const items = [
    { label: "Total Users", value: stats ? formatCount(stats.totalUsers) : "—", icon: Users },
    { label: "24h Volume", value: stats ? formatVolume(stats.tradingVolume24h) : "—", icon: ChartNoAxesCombined },
    { label: "Markets", value: stats ? formatCount(stats.totalMarkets) : "—", icon: ShieldCheck },
    { label: "Settled", value: stats ? formatCount(stats.totalSettled) : "—", icon: ShieldCheck },
    { label: "Total Volume", value: stats ? formatVolume(stats.totalTradingVolume) : "—", icon: ChartNoAxesCombined },
  ];

  return (
    <section className="dashboard-overview" aria-labelledby="dashboard-overview-title">
      <div className="section-heading dashboard-overview-heading">
        <div>
          <span className="eyebrow">ASSET ORACLE AT A GLANCE</span>
          <h2 id="dashboard-overview-title">Platform statistics</h2>
        </div>
        {loading && <span className="network-label" role="status">Updating…</span>}
      </div>
      <div className="dashboard-stats-grid">
        {items.map(({ label, value, icon: Icon }) => (
          <article className="dashboard-stat-card" key={label}>
            <span className="dashboard-stat-icon"><Icon size={19} aria-hidden="true" /></span>
            <span className="dashboard-stat-label">{label}</span>
            <strong>{value}</strong>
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
  onOpenReferrals,
  onOpenDevelopers,
}: HomePageProps) {
  const motionPhrases = MOTION_PHRASES;
  const [motionPhraseIndex, setMotionPhraseIndex] = useState(() => currentPhraseIndex(MOTION_PHRASES.length));
  const motionPhrase = motionPhrases[motionPhraseIndex];
  const heroTitleFirst = "Real-world truth.";
  const heroTitleSecond = "On-chain.";
  const heroDescriptionText = "Predict real-world events. Every result is settled with evidence you can check.";
  const typewriterText = heroTitleFirst + heroTitleSecond + heroDescriptionText;
  const [typedCharacters, setTypedCharacters] = useState(0);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let typingTimer: number | undefined;
    let restartTimer: number | undefined;
    let cancelled = false;

    const stopTimers = () => {
      if (typingTimer !== undefined) window.clearInterval(typingTimer);
      if (restartTimer !== undefined) window.clearTimeout(restartTimer);
      typingTimer = undefined;
      restartTimer = undefined;
    };

    const typeCycle = () => {
      if (cancelled) return;
      stopTimers();
      if (motionPreference.matches) {
        setTypedCharacters(typewriterText.length);
        return;
      }

      setTypedCharacters(0);
      let cursor = 0;
      typingTimer = window.setInterval(() => {
        cursor += 1;
        setTypedCharacters(cursor);
        if (cursor >= typewriterText.length) {
          if (typingTimer !== undefined) window.clearInterval(typingTimer);
          typingTimer = undefined;
          restartTimer = window.setTimeout(typeCycle, 30000);
        }
      }, 42);
    };

    const handleMotionPreference = () => {
      if (motionPreference.matches) {
        stopTimers();
        setTypedCharacters(typewriterText.length);
      } else {
        typeCycle();
      }
    };

    typeCycle();
    motionPreference.addEventListener("change", handleMotionPreference);
    return () => {
      cancelled = true;
      stopTimers();
      motionPreference.removeEventListener("change", handleMotionPreference);
    };
  }, [typewriterText.length]);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;

    // The phrase is picked from the clock, so it always moves on to the next one in order and
    // starts a new round after the last. It also survives the page being redrawn.
    const syncPhrase = () => {
      const next = currentPhraseIndex(motionPhrases.length);
      setMotionPhraseIndex((current) => (current === next ? current : next));
    };

    const syncMotionPreference = () => {
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
      if (!motionPreference.matches) {
        syncPhrase();
        timer = window.setInterval(syncPhrase, 100);
      }
    };

    syncMotionPreference();
    motionPreference.addEventListener("change", syncMotionPreference);
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      motionPreference.removeEventListener("change", syncMotionPreference);
    };
  }, []);

  const liveNow = markets.filter((market) => market.status.toLowerCase() === "open" || market.status.toLowerCase() === "live");
  const spotlightMarkets = (liveNow.length ? liveNow : markets).slice(0, 5);

  return (
    <>
      <section className="hero">
        <div className="hero-layout">
          <div className="hero-copy">
            <span className="eyebrow">PREDICT <span>·</span> VERIFY <span>·</span> BUILD</span>
            <h1 className="hero-typewriter" aria-label="Real-world truth. On-chain."><span className="hero-typewriter-primary">{typewriterText.slice(0, Math.min(typedCharacters, heroTitleFirst.length))}</span>{typedCharacters > heroTitleFirst.length && <><br /><span>{typewriterText.slice(heroTitleFirst.length, Math.min(typedCharacters, heroTitleFirst.length + heroTitleSecond.length))}</span></>}</h1>
            <p className="hero-description hero-typewriter-description">{typewriterText.slice(heroTitleFirst.length + heroTitleSecond.length, Math.max(heroTitleFirst.length + heroTitleSecond.length, typedCharacters))}</p>
            <div className="hero-motion-line" aria-live="polite" aria-atomic="true">
              <span className="hero-motion-label">THE ORACLE IS BUILT TO</span>
              <span className="hero-motion-phrase" key={motionPhrase}>{motionPhrase}</span>
            </div>
            <div className="hero-actions">
              <button className="primary-button" type="button" onClick={onExploreMarkets}>Explore markets <ArrowUpRight size={16} /></button>
              <button className="text-action" type="button" onClick={onOpenDevelopers}>Use the API <ArrowUpRight size={15} /></button>
              <span className="network-label"><span className="network-dot" />{NETWORK.isTestnet ? "Testnet preview" : NETWORK.label}</span>
            </div>
          </div>

          <aside className="hero-globe" aria-label="Asset Oracle market categories">
            <div className="globe-stage" aria-hidden="true">
              <div className="globe-halo"></div>
              <svg className="oracle-globe-svg" viewBox="0 0 360 360" role="presentation">
                <defs>
                  <radialGradient id="oracle-globe-fill" cx="34%" cy="27%" r="78%">
                    <stop offset="0%" stopColor="#1D6675" />
                    <stop offset="54%" stopColor="#0B2A35" />
                    <stop offset="100%" stopColor="#071A24" />
                  </radialGradient>
                  <clipPath id="oracle-globe-clip"><circle cx="180" cy="180" r="128" /></clipPath>
                </defs>
                <circle cx="180" cy="180" r="137" fill="none" stroke="var(--accent)" strokeOpacity=".28" strokeWidth="1" />
                <circle cx="180" cy="180" r="128" fill="url(#oracle-globe-fill)" stroke="var(--highlight)" strokeOpacity=".7" strokeWidth="1.4" />
                <g clipPath="url(#oracle-globe-clip)" fill="none" stroke="var(--accent)" strokeOpacity=".55" strokeWidth="1.15">
                  <ellipse cx="180" cy="180" rx="58" ry="128" />
                  <ellipse cx="180" cy="180" rx="105" ry="128" />
                  <ellipse cx="180" cy="180" rx="128" ry="43" />
                  <ellipse cx="180" cy="180" rx="128" ry="86" />
                  <path d="M52 180H308M65 132H295M65 228H295" strokeOpacity=".36" />
                  <path d="M100 100C122 116 132 139 124 158S109 202 133 222 157 253 151 278" stroke="var(--teal)" strokeOpacity=".8" />
                  <path d="M207 58C194 92 214 115 231 137S249 180 227 204 211 250 236 278" stroke="var(--teal)" strokeOpacity=".8" />
                </g>
                <circle cx="180" cy="180" r="128" fill="none" stroke="var(--highlight)" strokeOpacity=".24" />
                <circle cx="180" cy="180" r="145" fill="none" stroke="var(--teal)" strokeOpacity=".45" strokeDasharray="2 8" />
              </svg>
              <span className="globe-node globe-node-one"></span>
              <span className="globe-node globe-node-two"></span>
              <span className="globe-node globe-node-three"></span>
            </div>
            <div className="globe-category-list">
              {["Digital Assets", "Real World Assets", "Economic Data", "Regional Events", "Sports"].map((category, index) => (
                <span className="globe-category" style={{ "--category-index": index } as React.CSSProperties} key={category}>
                  <span className="globe-category-dot"></span>{category}
                </span>
              ))}
            </div>
            <span className="globe-caption">FIVE MARKETS · ONE ORACLE</span>
          </aside>
        </div>
      </section>

      <section className="featured-markets market-spotlight-section" aria-labelledby="featured-markets-title">
        <div className="featured-markets-heading">
          <div>
            <span className="eyebrow">LIVE NOW</span>
            <h2 id="featured-markets-title">What would you back?</h2>
          </div>
          <button className="text-action" type="button" onClick={onExploreMarkets}>All markets <ArrowUpRight size={15} /></button>
        </div>
        {marketsLoading ? (
          <div className="featured-market-placeholder" role="status" aria-live="polite">Loading markets…</div>
        ) : marketsError ? (
          <div className="featured-market-placeholder" role="alert">Markets are unavailable right now.</div>
        ) : markets.length === 0 ? (
          <div className="featured-market-placeholder" role="status">
            <span className="featured-market-orbit" aria-hidden="true">◎</span>
            <strong>No live markets right now.</strong>
            <button className="text-action" type="button" onClick={onExploreMarkets}>Browse markets <ArrowUpRight size={15} /></button>
          </div>
        ) : (
          <MarketSpotlight markets={spotlightMarkets} onOpenMarket={onOpenMarket} />
        )}
      </section>

      <DashboardOverview />

      <section className="principles" aria-label="How it works">
        <article className="principle"><span className="principle-number">01</span><h2>Pick a market</h2><p>Read the question and its rules.</p></article>
        <article className="principle"><span className="principle-number">02</span><h2>Make your prediction</h2><p>Connect your wallet and stake.</p></article>
        <article className="principle"><span className="principle-number">03</span><h2>Check the result</h2><p>See the evidence and the on-chain record.</p></article>
      </section>

      <section className="home-faq" aria-labelledby="home-faq-title">
        <div className="home-faq-intro">
          <span className="eyebrow">GOOD TO KNOW</span>
          <h2 id="home-faq-title">Frequently asked questions.</h2>
        </div>
        <div className="home-faq-list">
          <details>
            <summary>What is Asset Oracle?</summary>
            <p>Asset Oracle is a prediction-market platform for real-world events in crypto, sports, economics, real-world assets and regional news. Every market states its question, its data source and its rules up front, so you know exactly how it will be decided.</p>
          </details>
          <details>
            <summary>How do I make a prediction?</summary>
            <p>Open a live market, read the question and its rules, then connect your wallet and stake on Yes or No before the market closes. After it closes you can follow its result, and a winning stake can be claimed from your Portfolio or Claims page.</p>
          </details>
          <details>
            <summary>How is a result decided?</summary>
            <p>When a market closes, the result is read from the data source named in its rules. Independent validators review that evidence, and there is a short challenge period before the result is final. The evidence and the on-chain record stay public, so anyone can check them. A market whose result cannot be determined fairly can be marked refundable.</p>
          </details>
          <details>
            <summary>Can I suggest a market?</summary>
            <p>Yes. Go to Markets and choose Propose a market, then submit a question with a clear rule and a reliable data source. Every proposal is reviewed before it is published. After you submit, open My Proposals to see whether it was approved or sent back to you for changes.</p>
          </details>
          <details>
            <summary>Is this real money?</summary>
            <p>{NETWORK.isTestnet
              ? "Not yet. Asset Oracle is running on the Asset Chain testnet, a test environment where tokens have no real-world value. Use it to learn how the platform works before mainnet."
              : `Yes. Asset Oracle runs on Asset Chain mainnet, and stakes and fees use real ${NETWORK.feeToken.symbol}. Only stake what you can afford to lose, and always confirm the network and contract before signing.`}</p>
          </details>
          <details>
            <summary>Can I use the data in my own app?</summary>
            <p>An API for prediction markets and DeFi apps is in development. It will be a paid service. To request early access, contact us from the Developers page.</p>
          </details>
        </div>
      </section>

      <section className="home-developers" aria-labelledby="home-developers-title">
        <div>
          <span className="eyebrow">FOR DEVELOPERS</span>
          <h2 id="home-developers-title">Verify outcomes with our API.</h2>
          <p>For prediction markets and DeFi apps. In development, with early access on request.</p>
        </div>
        <button className="primary-button" type="button" onClick={onOpenDevelopers}>Developers <ArrowUpRight size={16} /></button>
      </section>

      <section className="referral-promo">
        <div className="referral-promo-icon"><Users size={24} /></div>
        <div className="referral-promo-copy">
          <span className="eyebrow">REFERRALS</span>
          <h2>Bring others into the Oracle.</h2>
          <p>A referral counts after the invited wallet makes its first qualifying prediction.</p>
        </div>
        <button className="primary-button" type="button" onClick={onOpenReferrals}>Leaderboard <ArrowUpRight size={16} /></button>
      </section>
    </>
  );
}
