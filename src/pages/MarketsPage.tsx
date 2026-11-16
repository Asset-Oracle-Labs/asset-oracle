import { useState } from "react";
import {
  ArrowUpRight,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { formatUnits } from "viem";
import type { DisplayMarket } from "./HomePage";
import type { MarketFilter } from "../types";
import SportIcon, { type SportKind } from "../components/SportIcon";
import EconomicIcon, { type EconomicIconKind } from "../components/EconomicIcon";
import MatchBanner, { getMatchIdentity } from "../components/MatchBanner";
import MarketDataPanel, { getDataPanelModel } from "../components/MarketDataPanel";
import BrandedSelect from "../components/BrandedSelect";
import { NETWORK, feeTokenDecimals } from "../config/network";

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

function formatMarketTime(value: string | undefined): string {
  if (!value) return "date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(date).replace("GMT+1", "WAT");
}

type MarketIdentityVisual = { imageUrl: string; alt: string; kind: "asset" | "flag" };

/**
 * Economics markets (exchange rates, Treasury yield, oil, volatility) get a drawn 3D-style icon,
 * chosen from the market's own data query rather than from words in its text.
 */
function getEconomicIconKind(market: DisplayMarket): EconomicIconKind | null {
  const query = market.resolutionRule?.query as Record<string, unknown> | undefined;
  const quote = typeof query?.quote === "string" ? query.quote.trim().toUpperCase() : "";
  if (/^[A-Z]{3}$/.test(quote)) return { type: "currency", code: quote };
  const series = typeof query?.seriesId === "string" ? query.seriesId.trim().toUpperCase() : "";
  if (series === "DGS10" || series === "DFF") return { type: "yield" };
  if (series === "DCOILWTICO" || series === "DCOILBRENTEU") return { type: "oil" };
  if (series === "VIXCLS") return { type: "volatility" };
  return null;
}

function getMarketIdentityVisual(market: DisplayMarket): MarketIdentityVisual | null {
  if (market.assetIdentity?.logoUrl) {
    return { imageUrl: market.assetIdentity.logoUrl, alt: market.assetIdentity.name, kind: "asset" };
  }
  const rule = market.resolutionRule;
  const query = rule?.query;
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
};

function getMarketTicker(market: DisplayMarket): string | null {
  const coinId = market.resolutionRule?.query?.coinId?.trim().toLowerCase();
  return coinId ? COIN_TICKERS[coinId] ?? null : null;
}

/** A small category mark for the card's top-left corner when the data panel carries the logo. */
function panelGlyph(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("rwa") || lower.includes("real-world")) return "▦";
  if (lower.includes("economic")) return "◔";
  return "◈";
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
  marketStakeDistribution: Map<string, { yesPercent: number; noPercent: number; hasSideStake: boolean }>;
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
  marketStakeDistribution,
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
}: MarketsPageProps) {
  // Newest first is the default everywhere, so the most recent market is always at the top.
  const [sortOrder, setSortOrder] = useState<"closing" | "newest" | "question">("newest");
  const [activeMarketSection, setActiveMarketSection] = useState<"browse" | "propose">("browse");
  const selectedSubjectCategory =
    categories.includes(activeCategory) &&
    !["All Markets", "Live", "Settled Markets"].includes(activeCategory)
      ? activeCategory
      : "All Markets";
  const subjectCategories = categories.filter(
    (category) => !["All Markets", "Live", "Settled Markets"].includes(category),
  );

  // Settled markets have their own "Settled" tab, so they are kept out of the "All" tab.
  const listedMarkets = activeCategory === "All Markets"
    ? markets.filter((market) => !settledMarketIds.has(market.id))
    : markets;

  // Keep all filtered published markets visible; sort locally without changing API or contract state.
  const visibleMarkets = [...listedMarkets].sort((a, b) => {
    if (sortOrder === "question") return a.question.localeCompare(b.question);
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

  function renderMarketCard(market: DisplayMarket, categoryIndex: number) {
    const sportsMarket = market.label.trim().toLowerCase() === "sports";
    const marketText = `${market.question} ${"description" in market ? String(market.description ?? "") : ""}`.toLowerCase();
    const sportKind: SportKind = market.sport ?? (/\b(nba|basketball|court|three[- ]pointer|dunk)\b/.test(marketText)
      ? "basketball"
      : /\b(tennis|wimbledon|atp|wta|grand slam|set point)\b/.test(marketText)
        ? "tennis"
        : "football");
    const economicKind = getEconomicIconKind(market);
    // A match market shows both teams in their own banner; it never borrows a logo or flag guessed from its wording.
    const matchIdentity = economicKind ? null : getMatchIdentity(market);
    // Digital Assets, RWA and Economics markets show a data panel that carries the logo, value and target.
    const dataPanel = matchIdentity ? null : getDataPanelModel(market);
    // An Economics icon replaces any logo or flag guessed from the market's wording.
    const identityVisual = economicKind || matchIdentity ? null : getMarketIdentityVisual(market);
    const ticker = getMarketTicker(market);
    // When the data panel carries the logo, the card's corner shows a small category mark instead.
    const headerEconomicKind = dataPanel ? null : economicKind;
    const headerVisual = dataPanel ? null : identityVisual;
    return (
      <article className={`market-card market-card-compact${matchIdentity ? " market-card-match" : ""}`} key={market.id}>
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
          <div className="market-card-badges">
            <span className="market-category">{market.label}</span>
            {settledMarketIds.has(market.id) ? (
              <span className="market-status market-status-settled">SETTLED</span>
            ) : liveMarketIds.has(market.id) ? (
              <span className="market-status market-status-live"><span className="live-indicator" aria-hidden="true" />LIVE</span>
            ) : market.onchainLifecycleStatus && market.onchainLifecycleStatus !== "CLOSED" && market.onchainLifecycleStatus !== "OPEN" ? (
              <span className="market-status">{market.onchainLifecycleStatus}</span>
            ) : (
              // A market that is not live has passed its closing time, even if the bot has not yet recorded the close on-chain.
              <span className="market-status">CLOSED</span>
            )}
          </div>
        </div>
        {matchIdentity && <MatchBanner identity={matchIdentity} />}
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
        {liveMarketIds.has(market.id) && (() => {
          const distribution = marketStakeDistribution.get(market.id);
          if (!distribution) return null;
          const { yesPercent, noPercent, hasSideStake } = distribution;
          return (
            <div className="market-sentiment" aria-label={`Current stake distribution: YES ${hasSideStake ? yesPercent.toFixed(1) + "%" : "no stakes"}, NO ${hasSideStake ? noPercent.toFixed(1) + "%" : "no stakes"}`}>
              <div className={`market-sentiment-track${hasSideStake ? "" : " market-sentiment-empty"}`} role="img" aria-label={hasSideStake ? `YES ${yesPercent.toFixed(1)}%, NO ${noPercent.toFixed(1)}%` : "No stakes yet"}>
                <div className="market-sentiment-yes" style={{ width: `${yesPercent}%` }} />
                <div className="market-sentiment-no" style={{ width: `${noPercent}%` }} />
              </div>
              <div className="market-sentiment-labels">
                <span className="market-sentiment-yes-label">YES {hasSideStake ? `${yesPercent.toFixed(1)}%` : "—"}</span>
                <span className="market-sentiment-no-label">NO {hasSideStake ? `${noPercent.toFixed(1)}%` : "—"}</span>
              </div>
            </div>
          );
        })()}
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
        <div className="market-card-statistics" aria-label="Market participation statistics">
          <span><Users size={15} aria-hidden="true" /> {market.participantCount === null || market.participantCount === undefined ? "—" : market.participantCount.toLocaleString()} participants</span>
          <span>Total staked: {market.totalStaked === null || market.totalStaked === undefined ? "—" : `${formatUnits(BigInt(market.totalStaked), feeTokenDecimals())} ${NETWORK.feeToken.symbol}`}</span>
        </div>
        <div className="market-card-bottom">
          <span className="market-status-note">{settledMarketIds.has(market.id) ? "Resolution confirmed on-chain" : `Closes ${formatMarketTime(market.closesAt)}`}</span>
        </div>
        <div className="market-card-action-row">
          {settledMarketIds.has(market.id) ? (
            <button className="primary-button open-market-button verify-market-button" type="button" onClick={() => onVerify(market)}><ShieldCheck size={15} /> Verify</button>
          ) : (
            <button
              className="primary-button open-market-button"
              type="button"
              onClick={() => onOpenMarket(market)}
              title={liveMarketIds.has(market.id) ? "Open market details and participate while open." : "View closed market details; staking is unavailable."}
            >
              {liveMarketIds.has(market.id) ? "Open Market" : "View Details"}
              <ArrowUpRight size={15} />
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
          {(["All Markets", "Live", "Settled Markets"] as MarketFilter[]).map((status) => (
            <button
              className={["category-button", "status-filter-button", activeCategory === status ? "active" : ""].filter(Boolean).join(" ")}
              key={status}
              type="button"
              onClick={() => onCategoryChange(status)}
              aria-pressed={activeCategory === status}
            >
              {status === "Live" && <span className="live-indicator" aria-hidden="true" />}
              {status === "Settled Markets" ? "Settled" : status === "All Markets" ? "All" : status}
            </button>
          ))}
        </div>

        <div className="market-category-filter">
          <label htmlFor="market-category-select">Category</label>
          <BrandedSelect
            id="market-category-select"
            className="market-category-branded-select"
            value={selectedSubjectCategory}
            onChange={(value) => onCategoryChange(value as MarketFilter)}
            options={[
              { value: "All Markets", label: "All categories" },
              ...subjectCategories.map((category) => ({
                value: category,
                label: category === "RWA" ? "Real-World Assets (RWA)" : category,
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
              onClick={() => onCategoryChange(category)}
              aria-pressed={activeCategory === category}
            >
              {category === "RWA" ? "Real-World Assets (RWA)" : category}
            </button>
          ))}
        </div>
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
              onChange={(value) => setSortOrder(value as "closing" | "newest" | "question")}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "closing", label: "Closing soonest" },
                { value: "question", label: "Question A–Z" },
              ]}
              ariaLabel="Sort markets"
            />
          </div>
        </div>
      )}

      {marketsLoading ? (
        <div className="empty-state" role="status"><h3>Loading published markets</h3><p>Retrieving approved markets from Asset Oracle.</p></div>
      ) : marketsError ? (
        <div className="empty-state" role="alert">
          <h3>Unable to load markets</h3><p>{marketsError}</p>
          <button className="primary-button" type="button" onClick={onRetryMarkets}>Try again</button>
        </div>
      ) : visibleMarkets.length === 0 ? (
        <div className="empty-state market-empty-state">
          <span className="market-empty-icon" aria-hidden="true"><Search size={22} /></span>
          <h3>{search.trim() ? "No matching markets" : activeCategory === "Live" ? "No live markets right now" : activeCategory === "Settled Markets" ? "No settled markets yet" : "No published markets in this category"}</h3>
          <p>{search.trim() ? "Try a different keyword or clear your search to see more published markets." : activeCategory === "Live" ? "Markets appear here only while on-chain status is open and the participation deadline has not passed." : activeCategory === "Settled Markets" ? "Markets move here after their on-chain settlement status is confirmed." : "Markets appear here after publication and are filtered by the selected category."}</p>
          {(search.trim() || activeCategory !== "All Markets") && (
            <button
              className="text-action"
              type="button"
              onClick={() => {
                onSearchChange("");
                onCategoryChange("All Markets");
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
        Published proposals come from the approved public-market API. On-chain markets and participation are shown separately when the verified {NETWORK.isTestnet ? "Enugu testnet" : NETWORK.label} contract is configured.
      </p>
      </>}
      {activeMarketSection === "propose" && <section className="empty-state market-propose-section"><h2>Propose a market</h2><p>Submit a new market question with clear resolution rules and a verifiable evidence source. Your proposal must be reviewed before it can be published.</p><button className="primary-button" type="button" onClick={onPropose}>Open proposal form</button></section>}
    </section>
  );
}
