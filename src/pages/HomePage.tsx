import { memo, useEffect, useRef, useState } from "react";
import { useDashboardStats } from "../data/queries";
import { MarketGridSkeleton, ValueSkeleton } from "../components/Skeletons";
import HomeProducts from "../components/HomeProducts";
import "./sitePages.css";
import { NETWORK } from "../config/network";
import { faqItems, HOME_FAQ } from "../content/faq";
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
  sport?: "football" | "basketball" | "tennis" | "american-football" | "cricket" | "mma" | "rugby" | "formula-1";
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
  onOpenReferrals: () => void;
  onOpenDevelopers: () => void;
  /** Testnet "Get started" guide, shown under the hero. */
  starterGuide?: React.ReactNode;
  /** Testnet "Quick Rounds only": the live-markets spotlight becomes a Quick Rounds invitation. */
  /** Opens Quick Rounds; when set (and not in Quick-Rounds-only mode) a Quick Rounds card sits under the spotlight. */
  onOpenQuickRounds?: () => void;
  /** Milestone 4: open the public track record. */
  onOpenTrackRecord?: () => void;
  /** Opens the full FAQ page. */
  onOpenFaq?: () => void;
};


const MOTION_PHRASES = ["make evidence traceable.", "bring clarity to outcomes.", "connect real-world data.", "put verification first."];
const PHRASE_SECONDS = 5;
const phraseClockStart = Date.now();
// The headline types itself out once per visit; coming back to Home shows it complete at once.
let heroTyped = false;

/** Which phrase is showing now: one after another, then round again from the first. */
function currentPhraseIndex(count: number) {
  return Math.floor((Date.now() - phraseClockStart) / (PHRASE_SECONDS * 1000)) % count;
}

// ---------------------------------------------------------------- hero motion
// Every moving part of the hero is its own small component, so typing, the rotating phrase and the
// globe never redraw the rest of the page. The globe and its glow are drawn once and then only
// moved by the graphics chip (CSS transforms), which keeps scrolling smooth on phones.

const HERO_TITLE_FIRST = "Real-world truth.";
const HERO_TITLE_SECOND = "On-chain.";
const HERO_DESCRIPTION = "Predict real-world events. Every result is settled with evidence you can check.";
const TYPEWRITER_TEXT = HERO_TITLE_FIRST + HERO_TITLE_SECOND + HERO_DESCRIPTION;

function prefersReducedMotion(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

/** The typed headline. Only this component updates while it types. */
function HeroTypewriter() {
  const [typed, setTyped] = useState(() => (heroTyped || prefersReducedMotion() ? TYPEWRITER_TEXT.length : 0));

  useEffect(() => {
    if (heroTyped || prefersReducedMotion()) {
      heroTyped = true;
      setTyped(TYPEWRITER_TEXT.length);
      return;
    }
    let frame = 0;
    let startedAt = 0;
    let last = -1;
    // One character every 42 ms, driven by the display's own refresh so it never piles up.
    const step = (now: number) => {
      if (!startedAt) startedAt = now;
      const next = Math.min(TYPEWRITER_TEXT.length, Math.floor((now - startedAt) / 42));
      if (next !== last) { last = next; setTyped(next); }
      if (next < TYPEWRITER_TEXT.length) frame = window.requestAnimationFrame(step);
      else heroTyped = true;
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const first = TYPEWRITER_TEXT.slice(0, Math.min(typed, HERO_TITLE_FIRST.length));
  const second = TYPEWRITER_TEXT.slice(HERO_TITLE_FIRST.length, Math.min(typed, HERO_TITLE_FIRST.length + HERO_TITLE_SECOND.length));
  const description = TYPEWRITER_TEXT.slice(HERO_TITLE_FIRST.length + HERO_TITLE_SECOND.length, Math.max(HERO_TITLE_FIRST.length + HERO_TITLE_SECOND.length, typed));
  return (
    <>
      <h1 className="hero-typewriter" aria-label="Real-world truth. On-chain."><span className="hero-typewriter-primary" data-glow={first}>{first}</span>{typed > HERO_TITLE_FIRST.length && <><br /><span data-glow={second}>{second}</span></>}</h1>
      <p className="hero-description hero-typewriter-description">{description}</p>
    </>
  );
}

/** The rotating phrase. It changes every few seconds with one timer, and only this text updates. */
function MotionPhrase() {
  const [index, setIndex] = useState(() => currentPhraseIndex(MOTION_PHRASES.length));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let timer = 0;
    const schedule = () => {
      const period = PHRASE_SECONDS * 1000;
      const untilNext = period - ((Date.now() - phraseClockStart) % period) + 20;
      timer = window.setTimeout(() => {
        if (!document.hidden) setIndex(currentPhraseIndex(MOTION_PHRASES.length));
        schedule();
      }, untilNext);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);
  const phrase = MOTION_PHRASES[index];
  return <span className="hero-motion-phrase" key={phrase}>{phrase}</span>;
}

/** Pauses the hero's CSS animations while it is scrolled out of view or the tab is hidden. */
function usePauseWhenHidden(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let onScreen = true;
    const apply = () => element.classList.toggle("ao-motion-paused", !onScreen || document.hidden);
    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => { onScreen = entry?.isIntersecting ?? true; apply(); }, { rootMargin: "80px" })
      : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", apply);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", apply);
    };
  }, [ref]);
}

/** Gives the glow layer the banner's own rounded corners, which differ by screen size. */
function useMatchCorners(source: React.RefObject<HTMLElement | null>, target: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const from = source.current;
    const to = target.current;
    if (!from || !to) return;
    const copy = () => { to.style.borderRadius = getComputedStyle(from).borderRadius; };
    copy();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(copy) : null;
    observer?.observe(from);
    return () => observer?.disconnect();
  }, [source, target]);
}

/**
 * The globe. Drawn once (memo, no state); it spins with a CSS transform and tilts in 3D towards the
 * pointer or the phone's movement by writing two CSS variables directly, never through React.
 */
const HeroGlobe = memo(function HeroGlobe() {
  const tiltRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = tiltRef.current;
    if (!element || prefersReducedMotion()) return;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    const write = () => {
      frame = 0;
      element.style.setProperty("--globe-tilt-x", `${targetX.toFixed(2)}deg`);
      element.style.setProperty("--globe-tilt-y", `${targetY.toFixed(2)}deg`);
    };
    const queue = (x: number, y: number) => {
      targetX = Math.max(-10, Math.min(10, x));
      targetY = Math.max(-12, Math.min(12, y));
      if (!frame) frame = window.requestAnimationFrame(write);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = element.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height, 1);
      queue(-dy * 14, dx * 16);
    };
    // Phones send a tilt reading about 60 times a second, even when the hand only shakes a little while scrolling.
    // Each reading restyled the globe and restarted its 600 ms ease, on every frame, even with the banner scrolled
    // away. Now a reading counts only while the globe is on screen, at most every 100 ms and when the tilt changes
    // by a quarter of a degree; the 600 ms ease makes it look the same.
    let onScreen = true;
    let lastOrientationAt = 0;
    let lastX = 0;
    let lastY = 0;
    const visibility = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => { onScreen = entry?.isIntersecting ?? true; })
      : null;
    visibility?.observe(element);
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      if (!onScreen || document.hidden) return;
      const now = performance.now();
      if (now - lastOrientationAt < 100) return;
      const x = (event.beta - 45) / 4;
      const y = event.gamma / 3;
      if (Math.abs(x - lastX) < 0.25 && Math.abs(y - lastY) < 0.25) return;
      lastOrientationAt = now;
      lastX = x;
      lastY = y;
      queue(x, y);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("deviceorientation", onOrientation, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onOrientation);
      visibility?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
      <aside ref={tiltRef} className="hero-globe" aria-label="Asset Oracle market categories">
        <div className="globe-stage" aria-hidden="true">
          <span className="globe-glow"></span>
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
          {["Digital Assets", "RWA", "Economic Data", "Regional Events", "Sports"].map((category, index) => (
            <span className="globe-category" style={{ "--category-index": index } as React.CSSProperties} key={category}>
              <span className="globe-category-dot"></span>{category}
            </span>
          ))}
        </div>
        <span className="globe-caption">FIVE MARKETS · ONE ORACLE</span>
      </aside>
  );
});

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
  onOpenReferrals,
  onOpenDevelopers,
  onOpenQuickRounds,
  onOpenTrackRecord,
  onOpenFaq,
  starterGuide,
}: HomePageProps) {
  const heroRef = useRef<HTMLElement>(null);
  const heroFrameRef = useRef<HTMLDivElement>(null);
  const breatheRef = useRef<HTMLSpanElement>(null);
  usePauseWhenHidden(heroFrameRef as React.RefObject<HTMLElement | null>);
  useMatchCorners(heroRef, breatheRef);

  const liveNow = markets.filter((market) => market.status.toLowerCase() === "open" || market.status.toLowerCase() === "live");
  const spotlightMarkets = (liveNow.length ? liveNow : markets).slice(0, 5);

  return (
    <>
      {/* The banner's breathing edge glow sits on its own layer just behind it, so it fades without redrawing the
          banner (style.css). It is outside the banner because the banner clips everything inside its edge. */}
      <div className="hero-frame" ref={heroFrameRef}>
      <span className="hero-breathe" ref={breatheRef} aria-hidden="true" />
      <section className="hero" ref={heroRef}>
        <div className="hero-layout">
          <div className="hero-copy">
            <span className="eyebrow">PREDICT <span>·</span> VERIFY <span>·</span> BUILD</span>
            <HeroTypewriter />
            <div className="hero-motion-line" aria-live="polite" aria-atomic="true">
              <span className="hero-motion-label">THE ORACLE IS BUILT TO</span>
              <MotionPhrase />
            </div>
            <div className="hero-actions">
              <button className="primary-button" type="button" onClick={onExploreMarkets}>Explore markets <ArrowUpRight size={16} /></button>
            </div>
          </div>

          <HeroGlobe />
        </div>
      </section>
      </div>

      {starterGuide}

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
        ) : markets.length === 0 ? (
          <div className="featured-market-placeholder" role="status">
            <span className="featured-market-orbit" aria-hidden="true">◎</span>
            <strong>No live markets right now.</strong>
            <button className="text-action" type="button" onClick={onExploreMarkets}>Browse markets <ArrowUpRight size={15} /></button>
          </div>
        ) : (
          <MarketSpotlight markets={spotlightMarkets} onOpenMarket={onOpenMarket} />
        )}
        {onOpenQuickRounds && (
          <div className="starter-cta home-quick-rounds" role="note">
            <div>
              <span className="eyebrow">QUICK ROUNDS</span>
              <strong>Will Bitcoin go up or down in the next 5 minutes? A new round every 5 minutes.</strong>
            </div>
            <button type="button" className="primary-button" onClick={onOpenQuickRounds}>Play Quick Rounds <ArrowUpRight size={15} /></button>
          </div>
        )}
        {onOpenTrackRecord && (
          <div className="starter-cta home-track-record" role="note">
            <div>
              <span className="eyebrow">TRACK RECORD</span>
              <strong>Every result is public: see how often the crowd was right, how each validator voted, and the on-chain proof.</strong>
            </div>
            <button type="button" className="primary-button" onClick={onOpenTrackRecord}>See the track record <ArrowUpRight size={15} /></button>
          </div>
        )}
      </section>

      <DashboardOverview />

      <section className="principles" aria-label="How it works">
        <article className="principle"><span className="principle-number">01</span><h2>Pick a market</h2><p>Read the question and its rules.</p></article>
        <article className="principle"><span className="principle-number">02</span><h2>Make your prediction</h2><p>Connect your wallet and stake.</p></article>
        <article className="principle"><span className="principle-number">03</span><h2>Check the result</h2><p>See the evidence and the on-chain record.</p></article>
      </section>

      <HomeProducts onExploreMarkets={onExploreMarkets} />

      <section className="home-faq" aria-labelledby="home-faq-title">
        <div className="home-faq-intro">
          <span className="eyebrow">GOOD TO KNOW</span>
          <h2 id="home-faq-title">Frequently asked questions.</h2>
        </div>
        <div className="home-faq-list">
          {faqItems({ isTestnet: NETWORK.isTestnet, feeTokenSymbol: NETWORK.feeToken.symbol })
            .filter((item) => (HOME_FAQ as readonly string[]).includes(item.question))
            .map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          {onOpenFaq && <button type="button" className="text-action home-faq-more" onClick={onOpenFaq}>See all questions <ArrowUpRight size={15} /></button>}
        </div>
      </section>

      <section className="home-developers" aria-labelledby="home-developers-title">
        <div>
          <span className="eyebrow">FOR DEVELOPERS</span>
          <h2 id="home-developers-title">Read outcomes with our API.</h2>
          <p>For prediction markets and DeFi apps. Create an API key from the Developers page.</p>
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
