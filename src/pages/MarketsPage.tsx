import { useEffect, useRef, type CSSProperties } from "react";
import { MarketGridSkeleton } from "../components/Skeletons";
import {
  ArrowUpRight,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { DisplayMarket } from "./HomePage";
import type { MarketFilter } from "../types";
import SportIcon, { type SportKind } from "../components/SportIcon";
import EconomicIcon, { type EconomicIconKind } from "../components/EconomicIcon";
import MatchBanner, { getMatchIdentity } from "../components/MatchBanner";
import MarketDataPanel, { getDataPanelModel } from "../components/MarketDataPanel";
import BrandedSelect from "../components/BrandedSelect";
import { NETWORK } from "../config/network";
import { formatUnits } from "viem";
import { feeTokenDecimals } from "../contracts/assetOracle";
import { categoryLine, formatClosesIn, sourceName } from "../utils/marketCard";
import { sportOf, subTabKeyOf, subTabsFor } from "../utils/marketGroups";
import { isUploadedImage } from "../utils/proposalImage";
import { brandLogoFor } from "../utils/brandLogos";
import "../marketCardTheme.css";
import { useQueryTab } from "../hooks/useRouteTab";

const SORT_ORDERS = ["closing", "newest", "popular", "question"] as const;
const STATUS_VIEWS = ["all", "live", "disputed", "refundable", "settled"] as const;
type StatusView = typeof STATUS_VIEWS[number];
/** Older links used ?category=live and ?category=settled-markets; those are now status filters. */
const LEGACY_STATUS_CATEGORIES: Partial<Record<MarketFilter, StatusView>> = { Live: "live", "Settled Markets": "settled" };
const STATUS_FILTER_BUTTONS: ReadonlyArray<readonly [StatusView, string]> = [
  ["all", "All"], ["live", "Live"], ["disputed", "Disputed"], ["refundable", "Refundable"], ["settled", "Settled"],
];
const SUB_TAB_KEYS: readonly string[] = ["all", ...new Set([...subTabsFor("Sports"), ...subTabsFor("Digital Assets")].map((tab) => tab.key))];

const STATUS_EMPTY_HINTS: Record<StatusView, string> = {
  all: "Markets appear here after publication and are filtered by the selected category.",
  live: "Markets appear here only while on-chain status is open and the participation deadline has not passed.",
  disputed: "Markets appear here while validators' result is in its challenge period or under dispute.",
  refundable: "Markets appear here when stakes can be refunded, for example when no result could be confirmed in time.",
  settled: "Markets move here after their on-chain settlement status is confirmed.",
};

function safeEvidenceUrl(value: string | undefined): URL | null {
  const source = value?.trim();
  if (!source || /[\s<>"']/u.test(source)) return null;
  try {
    // Validators sometimes record a domain such as "FireScreener.com" rather
    // than a fully qualified URL. Treat bare domains as HTTPS source links.
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(source) ? source : `https://${source}`;
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.hostname.startsWith(".") || url.hostname.endsWith(".")) return null;
    return url;
  } catch {
    return null;
  }
}

type MarketIdentityVisual = { imageUrl: string; alt: string; kind: "asset" | "flag" | "badge" };

/**
 * Economics markets (exchange rates, Treasury yield, oil, volatility) get a drawn 3D-style icon,
 * chosen from the market's own data query rather than from words in its text.
 */
function getEconomicIconKind(market: DisplayMarket): EconomicIconKind | null {
  const query = market.resolutionRule?.query as Record<string, unknown> | undefined;
  const quote = typeof query?.quote === "string" ? query.quote.trim().toUpperCase() : "";
  const base = typeof query?.base === "string" ? query.base.trim().toUpperCase() : "";
  // Show the currency the market is about: the non-dollar side (EUR/USD shows the euro, USD/NGN the naira).
  if (/^[A-Z]{3}$/.test(quote)) return { type: "currency", code: quote === "USD" && /^[A-Z]{3}$/.test(base) ? base : quote };
  const series = typeof query?.seriesId === "string" ? query.seriesId.trim().toUpperCase() : "";
  if (series === "DGS10" || series === "DFF") return { type: "yield" };
  if (series === "DCOILWTICO" || series === "DCOILBRENTEU") return { type: "oil" };
  if (series === "VIXCLS") return { type: "volatility" };
  // US official releases (BLS): inflation, core inflation, unemployment, jobs and producer prices.
  const blsTopics: Record<string, "inflation" | "core-inflation" | "unemployment" | "jobs" | "ppi"> = {
    CUUR0000SA0: "inflation", CUUR0000SA0L1E: "core-inflation", LNS14000000: "unemployment", CES0000000001: "jobs", WPSFD4: "ppi",
  };
  if (blsTopics[series]) return { type: "data", topic: blsTopics[series] };
  return null;
}

function getMarketIdentityVisual(market: DisplayMarket): MarketIdentityVisual | null {
  // Our own circular logos fill the whole disc and win over provider logos.
  const ownLogo = brandLogoFor(market.resolutionRule as Parameters<typeof brandLogoFor>[0]);
  if (ownLogo) return { imageUrl: ownLogo.url, alt: ownLogo.alt, kind: "badge" };
  if (market.assetIdentity?.logoUrl) {
    return { imageUrl: market.assetIdentity.logoUrl, alt: market.assetIdentity.name, kind: "asset" };
  }
  const rule = market.resolutionRule;
  const query = rule?.query;
  // A picture the proposer attached comes before any logo guessed from the market's wording.
  const uploadedImage = (query as { image?: unknown } | undefined)?.image;
  if (isUploadedImage(uploadedImage)) {
    return { imageUrl: uploadedImage, alt: "Market image", kind: "asset" };
  }
  const marketText = `${market.question} ${market.description} ${query?.search ?? ""}`.toLowerCase();
  const coinId = query?.coinId?.trim().toLowerCase();

  // Market subject identity is independent of the provider used for resolution evidence.
  // Use the known Bitcoin image as a safe fallback when backend metadata is unavailable.
  if (coinId === "bitcoin" || /\b(bitcoin|btc)\b/.test(marketText)) {
    return {
      imageUrl: "https://assets.coingecko.com/coins/images/1/small/bitcoin.png?1696501400",
      alt: "Bitcoin",
      kind: "asset",
    };
  }

  const country = query?.country?.trim().toUpperCase();
  const countryCodes: Record<string, string> = {
    NGA: "ng", NG: "ng", GHA: "gh", GH: "gh", KEN: "ke", KE: "ke",
    ZAF: "za", ZA: "za", USA: "us", US: "us", GBR: "gb", GB: "gb",
  };
  const countryCode = (country && countryCodes[country]) ||
    (/\bnigeria\b/.test(marketText) ? "ng" : "");
  if (countryCode) {
    const countryName = country === "NGA" || country === "NG" || /\bnigeria\b/.test(marketText)
      ? "Nigeria"
      : country ?? "Country";
    return {
      imageUrl: `https://flagcdn.com/w80/${countryCode}.png`,
      alt: `${countryName} flag`,
      kind: "flag",
    };
  }

  return null;
}

// Shown when a token logo is unavailable or fails to load, so a card never shows just a number.
const COIN_TICKERS: Record<string, string> = {
  bitcoin: "BTC",
  ethereum: "ETH",
  binancecoin: "BNB",
  solana: "SOL",
  ripple: "XRP",
  "xend-finance": "RWA",
  wicrypt: "WNT",
  tether: "USDT",
  "usd-coin": "USDC",
  dai: "DAI",
  "compliant-naira": "cNGN",
  "zarp-stablecoin": "ZARP",
  "celo-kenyan-shilling": "KESm",
  cghs: "GHSm",
  "phoenix-token-2": "PHT",
  "wiki-cat": "WKC",
  "ocicat-token": "OCICAT",
  "water-rabbit": "WAR",
  "giant-token": "GTAN",
  "crepe-2": "CREPE",
  tartswap: "TART",
};

function getMarketTicker(market: DisplayMarket): string | null {
  const coinId = market.resolutionRule?.query?.coinId?.trim().toLowerCase();
  return coinId ? COIN_TICKERS[coinId] ?? null : null;
}

/** A small category mark for the card's top-left corner when the data panel carries the logo. */
function panelGlyph(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("rwa") || lower.includes("real-world") || lower.includes("real world")) return "▦";
  if (lower.includes("economic")) return "◔";
  return "◈";
}

/** The colour a whole card is dressed in, chosen from the market's category. */
function cardAccent(label: string): string | null {
  const lower = label.toLowerCase();
  if (lower.includes("digital") || lower.includes("crypto")) return "#12D9F5";
  if (lower.includes("rwa") || lower.includes("real world") || lower.includes("real-world")) return "#2FD98A";
  if (lower.includes("economic")) return "#F5B93A";
  if (lower.includes("sport")) return "#4F8CFF";
  if (lower.includes("regional")) return "#F26B8A";
  return null;
}

const tickerBadgeStyle = { fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.02em" } as const;

type MarketsPageProps = {
  categories: MarketFilter[];
  activeCategory: MarketFilter;
  search: string;
  markets: DisplayMarket[];
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  marketOutcomes: Map<string, number>;
  marketEvidenceSources: Map<string, string>;
  onVerify: (market: DisplayMarket) => void;
  marketsLoading: boolean;
  marketsError: string;
  proposalMessage: string;
  walletConnected: boolean;
  onConnect: () => void;
  onCategoryChange: (category: MarketFilter) => void;
  onSearchChange: (value: string) => void;
  onPropose: () => void;
  onTrackProposal: () => void;
  onRetryMarkets: () => void;
  onOpenMarket: (market: DisplayMarket) => void;
  /** "propose" when the address is /markets/propose. */
  section: "browse" | "propose";
  onSectionChange: (section: "browse" | "propose") => void;
};

export default function MarketsPage({
  categories,
  activeCategory,
  search,
  markets,
  liveMarketIds,
  settledMarketIds,
  marketOutcomes,
  marketEvidenceSources,
  onVerify,
  marketsLoading,
  marketsError,
  proposalMessage,
  walletConnected,
  onCategoryChange,
  onSearchChange,
  onPropose,
  onTrackProposal,
  onRetryMarkets,
  onOpenMarket,
  section: activeMarketSection,
  onSectionChange: setActiveMarketSection,
}: MarketsPageProps) {
  // Newest first is the default everywhere, so the most recent market is always at the top.
  // These choices are kept for the visit, so coming back to Markets shows the same view.
  // These views are part of the address (?sort=closing, ?status=disputed, ?sub=football), so a
  // refresh or a shared link opens the same list.
  const [sortOrder, setSortOrder] = useQueryTab("markets-sort", "sort", SORT_ORDERS, "newest");
  // The status row (All, Live, Disputed, Refundable, Settled) and the category (with its sub-tab) are two separate
  // filters that work together: Live + Digital Assets + Major Coins shows only live major-coin markets. Choosing a
  // category or sub-tab never resets the status, and choosing a status never resets the category.
  const [statusParam, setStatusParam] = useQueryTab<StatusView>("markets-status-view", "status", STATUS_VIEWS, "all");
  const legacyStatus = LEGACY_STATUS_CATEGORIES[activeCategory];
  const statusView: StatusView = legacyStatus ?? statusParam;
  // An old ?category=live link becomes the Live status across all categories.
  useEffect(() => {
    if (!legacyStatus) return;
    setStatusParam(legacyStatus);
    onCategoryChange("All Markets");
  }, [legacyStatus, setStatusParam, onCategoryChange]);
  const changeCategory = (category: MarketFilter) => onCategoryChange(category);
  const isDisputedMarket = (market: DisplayMarket) => market.onchainLifecycleStatus === "DISPUTED" || market.onchainLifecycleStatus === "ARBITRATION";
  const isRefundableMarket = (market: DisplayMarket) => market.onchainLifecycleStatus === "REFUNDABLE";
  const matchesStatus = (market: DisplayMarket): boolean => {
    switch (statusView) {
      case "live": return liveMarketIds.has(market.id);
      case "settled": return settledMarketIds.has(market.id);
      case "disputed": return isDisputedMarket(market);
      case "refundable": return isRefundableMarket(market);
      // Settled, Disputed and Refundable markets have their own filters, so "All" leaves them out in every category.
      default: return !settledMarketIds.has(market.id) && !isDisputedMarket(market) && !isRefundableMarket(market);
    }
  };
  const selectedSubjectCategory =
    categories.includes(activeCategory) &&
    !["All Markets", "Live", "Settled Markets"].includes(activeCategory)
      ? activeCategory
      : "All Markets";
  const subjectCategories = categories.filter(
    (category) => !["All Markets", "Live", "Settled Markets"].includes(category),
  );

  // Sports and Digital Assets have sub-tabs (game or kind of token). Choosing another category starts again at "All".
  const subTabs = subTabsFor(activeCategory);
  const [subTab, setSubTab] = useQueryTab<string>("markets-sub-tab", "sub", SUB_TAB_KEYS, "all");
  // Choosing another category starts again at "All" (but returning to the page keeps the sub-tab).
  const previousCategory = useRef(activeCategory);
  useEffect(() => {
    if (previousCategory.current === activeCategory) return;
    previousCategory.current = activeCategory;
    setSubTab("all");
  }, [activeCategory, setSubTab]);
  const activeSubTab = subTabs.some((tab) => tab.key === subTab) ? subTab : "all";
  // Only markets that match the chosen status are listed and counted.
  const statusMarkets = markets.filter(matchesStatus);
  const subTabCounts = new Map<string, number>();
  for (const market of statusMarkets) {
    const key = subTabKeyOf(activeCategory, market);
    subTabCounts.set(key, (subTabCounts.get(key) ?? 0) + 1);
  }
  const subTabLabel = subTabs.find((tab) => tab.key === activeSubTab)?.label ?? "";

  const listedMarkets = activeSubTab === "all"
    ? statusMarkets
    : statusMarkets.filter((market) => subTabKeyOf(activeCategory, market) === activeSubTab);

  // Keep all filtered published markets visible; sort locally without changing API or contract state.
  const visibleMarkets = [...listedMarkets].sort((a, b) => {
    if (sortOrder === "question") return a.question.localeCompare(b.question);
    if (sortOrder === "popular") {
      const people = (b.participantCount ?? 0) - (a.participantCount ?? 0);
      if (people !== 0) return people;
      const stakedA = BigInt(a.totalStaked ?? "0");
      const stakedB = BigInt(b.totalStaked ?? "0");
      return stakedB > stakedA ? 1 : stakedB < stakedA ? -1 : 0;
    }
    const dateA = Date.parse(a.closesAt ?? "");
    const dateB = Date.parse(b.closesAt ?? "");
    if (sortOrder === "newest") {
      if (!Number.isNaN(dateA) && !Number.isNaN(dateB) && dateA !== dateB) return dateB - dateA;
      return b.id.localeCompare(a.id);
    }
    if (Number.isNaN(dateA)) return 1;
    if (Number.isNaN(dateB)) return -1;
    return dateA - dateB;
  });

  // Live markets that close within a day, soonest first: shown above the list while browsing.
  const nowMs = Date.now();
  const closingSoon = search.trim() || (statusView !== "all" && statusView !== "live") || activeSubTab !== "all"
    ? []
    : statusMarkets
      .filter((market) => {
        const closes = Date.parse(market.closesAt ?? "");
        const live = (market.onchainLifecycleStatus ?? "OPEN") === "OPEN";
        return live && !Number.isNaN(closes) && closes > nowMs && closes - nowMs < 24 * 3_600_000;
      })
      .sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt))
      .slice(0, 4);

  // "No live Football markets right now", "No disputed Real World Assets markets", …
  const sectionName = subTabLabel || (selectedSubjectCategory === "All Markets" ? "" : selectedSubjectCategory === "RWA" ? "Real World Assets" : selectedSubjectCategory);
  const statusWord = statusView === "all" ? "" : statusView;
  const emptyTitle = !statusWord && !sectionName
    ? "No published markets yet"
    : `No ${[statusWord, sectionName].filter(Boolean).join(" ")} markets ${statusView === "live" ? "right now" : "yet"}`;

  function formatPool(market: DisplayMarket): string {
    const people = market.participantCount ?? 0;
    const staked = market.totalStaked ? Number(formatUnits(BigInt(market.totalStaked), feeTokenDecimals())) : 0;
    return `${staked.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${NETWORK.feeToken.symbol} · ${people} ${people === 1 ? "person" : "people"}`;
  }

  /** mini: the same card at the "Closing soon" size (no banner, data panel or description). */
  function renderMarketCard(market: DisplayMarket, categoryIndex: number, mini = false) {
    const sportsMarket = market.label.trim().toLowerCase() === "sports";
    const sportKind: SportKind = sportOf(market);
    const economicKind = getEconomicIconKind(market);
    // A match market shows both teams in their own banner; it never borrows a logo or flag guessed from its wording.
    const matchIdentity = economicKind ? null : getMatchIdentity(market);
    // Digital Assets, RWA and Economics markets show a data panel that carries the logo, value and target.
    const dataPanel = matchIdentity || mini ? null : getDataPanelModel(market);
    // An Economics icon replaces any logo or flag guessed from the market's wording.
    const identityVisual = economicKind || matchIdentity ? null : getMarketIdentityVisual(market);
    const ticker = getMarketTicker(market);
    // When the data panel carries the logo, the card's corner shows a small category mark instead.
    const headerEconomicKind = dataPanel ? null : economicKind;
    const headerVisual = dataPanel ? null : identityVisual;
    const cardSource = sourceName(market.resolutionRule?.sourceId);
    const accent = cardAccent(market.label);
    return (
      <article
        className={`market-card market-card-compact${mini ? " market-card-mini" : ""}${matchIdentity && !mini ? " market-card-match" : ""}${accent ? " market-theme" : ""}`}
        style={accent ? ({ "--theme-accent": accent } as CSSProperties) : undefined}
        key={market.id}
      >
        <div className="market-card-top">
          <span className={`market-symbol market-identity-symbol${headerVisual || headerEconomicKind ? " has-image" : ""}`}>
            {dataPanel ? (
              <span style={tickerBadgeStyle} aria-hidden="true">{panelGlyph(market.label)}</span>
            ) : headerEconomicKind ? (
              <EconomicIcon kind={headerEconomicKind} />
            ) : matchIdentity ? (
              <SportIcon sport={sportKind} size={25} />
            ) : headerVisual ? (
              <img
                className={`market-identity-image market-identity-image-${headerVisual.kind}`}
                src={headerVisual.imageUrl}
                alt={headerVisual.alt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.hidden = true;
                  event.currentTarget.parentElement?.classList.add("is-fallback");
                }}
              />
            ) : sportsMarket ? (
              <SportIcon sport={sportKind} size={25} />
            ) : ticker ? (
              <span style={tickerBadgeStyle}>{ticker}</span>
            ) : (
              `#${categoryIndex + 1}`
            )}
            {headerVisual && <span className="market-identity-fallback" aria-hidden="true">{sportsMarket ? <SportIcon sport={sportKind} size={25} /> : ticker ? <span style={tickerBadgeStyle}>{ticker}</span> : `#${categoryIndex + 1}`}</span>}
          </span>
          <span className="market-category market-card-kicker">{categoryLine(market.label, sportsMarket ? sportKind : null)}</span>
          <div className="market-card-badges">
            {settledMarketIds.has(market.id) ? (
              <span className="market-status market-status-settled">SETTLED</span>
            ) : liveMarketIds.has(market.id) ? (
              <span className="market-status market-status-live">OPEN</span>
            ) : market.onchainLifecycleStatus && market.onchainLifecycleStatus !== "CLOSED" && market.onchainLifecycleStatus !== "OPEN" ? (
              <span className="market-status">{market.onchainLifecycleStatus}</span>
            ) : (
              // A market that is not live has passed its closing time, even if the bot has not yet recorded the close on-chain.
              <span className="market-status">CLOSED</span>
            )}
          </div>
        </div>
        {matchIdentity && !mini && <MatchBanner identity={matchIdentity} />}
        {dataPanel && (
          <MarketDataPanel
            model={dataPanel}
            imageUrl={economicKind ? undefined : identityVisual?.imageUrl}
            imageAlt={identityVisual?.alt}
            imageKind={identityVisual?.kind}
            icon={economicKind ? <EconomicIcon kind={economicKind} /> : undefined}
            fallbackText={ticker ?? undefined}
          />
        )}
        <h3>{market.question}</h3>
        {!mini && market.description?.trim() && <p className="market-card-desc">{market.description}</p>}
        {settledMarketIds.has(market.id) && (() => {
          const outcome = marketOutcomes.get(market.id);
          const label = outcome === 1 ? "YES" : outcome === 2 ? "NO" : outcome === 3 ? "INVALID" : "Outcome pending";
          const sourceUrl = safeEvidenceUrl(marketEvidenceSources.get(market.id));
          return (
            <div className="settled-outcome-preview">
              <div className="settled-outcome-result"><span>Final outcome</span><strong className={label === "YES" ? "outcome-yes" : label === "NO" ? "outcome-no" : ""}>{label}</strong></div>
              <div className="settled-verified-source">
                <span>Verified source</span>
                {sourceUrl ? (
                  <a href={sourceUrl.href} target="_blank" rel="noopener noreferrer" aria-label={`Open verified source ${sourceUrl.hostname} in a new tab`}>
                    {sourceUrl.hostname.replace(/^www\./i, "")} <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <strong>{marketEvidenceSources.get(market.id)?.trim() || "Source not recorded on-chain"}</strong>
                )}
              </div>
            </div>
          );
        })()}
        {market.oddsYes !== null && market.oddsYes !== undefined && !settledMarketIds.has(market.id) && (
          <div className="market-card-odds" aria-label={`${market.oddsYes}% of the pool on YES, ${100 - market.oddsYes}% on NO`}>
            <div className="market-card-odds-labels"><span>YES {market.oddsYes}%</span><span>{formatPool(market)}</span><span>NO {100 - market.oddsYes}%</span></div>
            <div className="market-card-odds-bar"><span style={{ width: `${Math.max(3, market.oddsYes)}%` }} /></div>
          </div>
        )}
        <div className="market-card-footline">
          <span className="market-card-closes">{settledMarketIds.has(market.id) ? "Resolution confirmed on-chain" : formatClosesIn(market.closesAt)}</span>
          {cardSource && !mini && <span className="market-card-source">Source: {cardSource}</span>}
        </div>
        <div className="market-card-action-row">
          {settledMarketIds.has(market.id) ? (
            <button className="market-card-link" type="button" onClick={() => onVerify(market)}>
              <span>Verify result</span>
              <ShieldCheck size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              className="market-card-link"
              type="button"
              onClick={() => onOpenMarket(market)}
              title={liveMarketIds.has(market.id) ? "Open market details and participate while open." : "View closed market details; staking is unavailable."}
            >
              <span>{liveMarketIds.has(market.id) ? "Open market" : "View details"}</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <section className="markets-section page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">DISCOVER</span>
          <h1>Markets</h1>
          <p>Browse approved markets by category.</p>
        </div>

      </div>

      <nav className="page-section-tabs" aria-label="Markets sections">
        <button type="button" className={activeMarketSection === "browse" ? "active" : ""} aria-pressed={activeMarketSection === "browse"} onClick={() => setActiveMarketSection("browse")}>Browse markets</button>
        <button type="button" className={activeMarketSection === "propose" ? "active" : ""} aria-pressed={activeMarketSection === "propose"} onClick={() => setActiveMarketSection("propose")}>Propose a market</button>
      </nav>
      {activeMarketSection === "browse" && <>
      {proposalMessage && (
        <div className="empty-state" role="status">
          <h3>Proposal received</h3>
          <p>{proposalMessage}</p>
          <p>Your proposal is awaiting review. Submission does not guarantee approval or publication.</p>
          {walletConnected && (
            <button className="text-action" type="button" onClick={onTrackProposal}>
              Track my proposal <ArrowUpRight size={15} />
            </button>
          )}
        </div>
      )}

      <label className="search-box">
        <Search size={19} aria-hidden="true" />
        <input type="search" placeholder="Search markets..." value={search}
          onChange={(event) => onSearchChange(event.target.value)} aria-label="Search markets" />
      </label>

      <div className="market-filter-panel">
        <div className="market-status-filters" role="group" aria-label="Filter markets by status">
          {STATUS_FILTER_BUTTONS.map(([view, label]) => (
            <button
              className={["category-button", "status-filter-button", statusView === view ? "active" : ""].filter(Boolean).join(" ")}
              key={view}
              type="button"
              onClick={() => setStatusParam(view)}
              aria-pressed={statusView === view}
            >
              {view === "live" && <span className="live-indicator" aria-hidden="true" />}
              {label}
            </button>
          ))}
        </div>

        <div className="market-category-filter">
          <label htmlFor="market-category-select">Category</label>
          <BrandedSelect
            id="market-category-select"
            className="market-category-branded-select"
            value={selectedSubjectCategory}
            onChange={(value) => changeCategory(value as MarketFilter)}
            options={[
              { value: "All Markets", label: "All categories" },
              ...subjectCategories.map((category) => ({
                value: category,
                label: category === "RWA" ? "Real World Assets" : category,
              })),
            ]}
            ariaLabel="Filter markets by category"
          />
        </div>

        <div className="category-list category-list-desktop" aria-label="Market categories">
          {categories.filter((category) => !["All Markets", "Live", "Settled Markets"].includes(category)).map((category) => (
            <button
              className={["category-button", activeCategory === category ? "active" : ""].filter(Boolean).join(" ")}
              key={category}
              type="button"
              onClick={() => changeCategory(category)}
              aria-pressed={activeCategory === category}
            >
              {category === "RWA" ? "Real World Assets" : category}
            </button>
          ))}
        </div>

        {subTabs.length > 0 && (
          <div className="market-sub-tabs" role="group" aria-label={`${activeCategory} types`}>
            {[{ key: "all", label: "All" }, ...subTabs].map((tab) => (
              <button
                className={["market-sub-tab", activeSubTab === tab.key ? "active" : ""].filter(Boolean).join(" ")}
                key={tab.key}
                type="button"
                onClick={() => setSubTab(tab.key)}
                aria-pressed={activeSubTab === tab.key}
              >
                {tab.label}
                <span className="market-sub-tab-count">{tab.key === "all" ? statusMarkets.length : subTabCounts.get(tab.key) ?? 0}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {!marketsLoading && !marketsError && visibleMarkets.length > 0 && (
        <div className="market-results-toolbar">
          <p className="market-results-count" aria-live="polite">
            <strong>{visibleMarkets.length}</strong> {visibleMarkets.length === 1 ? "market" : "markets"} found
            {search.trim() ? <span> for “{search.trim()}”</span> : null}
          </p>
          <div className="market-sort-control">
            <label htmlFor="market-sort-select">Sort by</label>
            <BrandedSelect
              id="market-sort-select"
              className="market-sort-branded-select"
              value={sortOrder}
              onChange={(value) => setSortOrder(value as "closing" | "newest" | "popular" | "question")}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "closing", label: "Closing soonest" },
                { value: "popular", label: "Most popular" },
                { value: "question", label: "Question A–Z" },
              ]}
              ariaLabel="Sort markets"
            />
          </div>
        </div>
      )}

      {!marketsLoading && closingSoon.length > 0 && (
        <section className="closing-soon-strip" aria-label="Closing soon">
          <span className="eyebrow">CLOSING SOON</span>
          <div className="closing-soon-list">
            {closingSoon.map((market, index) => renderMarketCard(market, index, true))}
          </div>
        </section>
      )}

      {marketsLoading ? (
        <MarketGridSkeleton />
      ) : marketsError ? (
        // Shown when the market service cannot be reached. Calm wording: it is usually temporary (a waking server).
        <div className="empty-state market-empty-state" role="status">
          <h3>Markets aren&apos;t available right now</h3>
          <p>We&apos;re refreshing the market list. Once markets are active, you&apos;ll find them here. Please check back in a moment.</p>
          <button className="primary-button" type="button" onClick={onRetryMarkets}>Refresh</button>
        </div>
      ) : visibleMarkets.length === 0 ? (
        <div className="empty-state market-empty-state">
          <span className="market-empty-icon" aria-hidden="true"><Search size={22} /></span>
          <h3>{search.trim() ? "No matching markets" : emptyTitle}</h3>
          <p>{search.trim() ? "Try a different keyword or clear your search to see more published markets." : STATUS_EMPTY_HINTS[statusView]}</p>
          {(search.trim() || activeCategory !== "All Markets" || statusView !== "all") && (
            <button
              className="text-action"
              type="button"
              onClick={() => {
                onSearchChange("");
                setStatusParam("all");
                changeCategory("All Markets");
              }}
            >
              Clear filters <ArrowUpRight size={15} />
            </button>
          )}
        </div>
      ) : (
        <div className="market-grid">{visibleMarkets.map((market, index) => renderMarketCard(market, index))}</div>
      )}

      <p className="market-disclaimer">
        Every market is reviewed before it is published. Read a market's rules before you predict{NETWORK.isTestnet ? ", and remember that testnet tokens have no real-world value" : ""}.
      </p>
      </>}
      {activeMarketSection === "propose" && <section className="empty-state market-propose-section"><h2>Propose a market</h2><p>Submit a new market question with clear resolution rules and a verifiable evidence source. Your proposal must be reviewed before it can be published.</p><button className="primary-button" type="button" onClick={onPropose}>Open proposal form</button></section>}
    </section>
  );
}
