import type { CSSProperties } from "react";
import { ArrowDownToLine, Users } from "lucide-react";
import { formatUnits } from "viem";
import type { DisplayMarket } from "../pages/HomePage";
import SportIcon, { type SportKind } from "./SportIcon";
import EconomicIcon, { type EconomicIconKind } from "./EconomicIcon";
import { economicDataTopicOf } from "../utils/economicTopics";
import CommunityBanner, { isCommunityMarket } from "./CommunityBanner";
import AppFlowBanner from "./AppFlowBanner";
import MatchBanner, { getMatchIdentity } from "./MatchBanner";
import MarketDataPanel, { getDataPanelModel } from "./MarketDataPanel";
import RegionalCard from "./RegionalCard";
import GenesisCard from "./GenesisCard";
import AssetChainCard from "./AssetChainCard";
import { appFlowModelOf } from "../utils/appFlow";
import { genesisCardModel } from "../utils/genesisCard";
import { assetChainCardModel } from "../utils/assetChainCard";
import { regionalSceneOf } from "../utils/regionalScene";
import { isUploadedImage } from "../utils/proposalImage";
import { brandLogoFor } from "../utils/brandLogos";
import { wealthPhotoOf } from "../utils/wealthPanel";
import { officialReleaseOf } from "../utils/officialReleases";
import { cardLookOf, categoryLine, decidedByLine, removalLine } from "../utils/marketCard";
import "../marketCardLooks.css";
import { sportOf } from "../utils/marketGroups";
import { type RegionalReading } from "../markets/marketApi";
import { NETWORK } from "../config/network";
import { useActiveFeeDecimals } from "../config/activeChain";
import { currentSettings, displayTimeZone, oddsLabel } from "../settings/settingsStore";
import { formatNumber, formatDateParts } from "../utils/intlCache";

/*
 * The normal market card, shared by the Markets page and Home (owner, 22 Dec 2026: Home's Trending row carries the
 * normal market card). Moved here unchanged from MarketsPage.
 */

export function cardStatus(market: DisplayMarket, liveIds: Set<string>, settledIds: Set<string>): string {
  if (settledIds.has(market.id) || market.onchainLifecycleStatus === "SETTLED") return "SETTLED";
  const status = (market.onchainLifecycleStatus ?? "").toUpperCase();
  if (status === "DISPUTED" || status === "ARBITRATION") return "DISPUTED";
  if (status === "REFUNDABLE") return "REFUNDABLE";
  if (liveIds.has(market.id) || status === "OPEN") {
    const closes = Date.parse(market.closesAt ?? "");
    return !Number.isNaN(closes) && closes <= Date.now() ? "CLOSED" : "OPEN";
  }
  return "CLOSED";
}
export function formatClosingDateTime(value: string | undefined): string {
  if (!value) return "Closing time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Closing time unavailable";
  const timeZone = displayTimeZone(currentSettings());
  return `Closing: ${formatDateParts(date, "en-NG", { dateStyle: "medium", timeStyle: "short", timeZone })}${timeZone ? "" : " (your time)"}`;
}
type MarketIdentityVisual = { imageUrl: string; alt: string; kind: "asset" | "flag" | "badge" };

/**
 * Economics markets (exchange rates, Treasury yield, oil, volatility) get a drawn 3D-style icon,
 * chosen from the market's own data query rather than from words in its text.
 */
export function getEconomicIconKind(market: DisplayMarket): EconomicIconKind | null {
  const query = market.resolutionRule?.query as Record<string, unknown> | undefined;
  const quote = typeof query?.quote === "string" ? query.quote.trim().toUpperCase() : "";
  const base = typeof query?.base === "string" ? query.base.trim().toUpperCase() : "";
  // Show the currency the market is about: the non-dollar side (EUR/USD shows the euro, USD/NGN the naira).
  if (/^[A-Z]{3}$/.test(quote)) return { type: "currency", code: quote === "USD" && /^[A-Z]{3}$/.test(base) ? base : quote };
  const series = typeof query?.seriesId === "string" ? query.seriesId.trim().toUpperCase() : "";
  if (series === "DCOILWTICO" || series === "DCOILBRENTEU") return { type: "oil" };
  if (series === "VIXCLS") return { type: "volatility" };
  // US official data with a designed badge: BLS release series, and FRED's series (owner, 29 Dec 2026).
  const topic = economicDataTopicOf(series);
  if (topic) return { type: "data", topic };
  if (series === "DFF") return { type: "yield" };
  // Official releases (owner, 29 Dec 2026): a drawn badge in place of the initials "OR".
  if (String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase() === "official-release") {
    const release = officialReleaseOf(query, market.question ?? "");
    if (release) return { type: "data", topic: release.topic };
  }
  return null;
}

export function getMarketIdentityVisual(market: DisplayMarket): MarketIdentityVisual | null {
  const rule = market.resolutionRule;
  const query = rule?.query;
  // A picture the proposer attached always wins: the server's logo guess reads the market's wording and used to hide
  // it (a proposal about "Asset Oracle" got a guessed coin logo instead of its own picture).
  const uploadedImage = (query as { image?: unknown } | undefined)?.image;
  if (isUploadedImage(uploadedImage)) {
    return { imageUrl: uploadedImage, alt: "Market image", kind: "asset" };
  }
  // RWA > Wealth (26 Dec 2026): the person's own photo, when there is one; otherwise the panel shows their initials.
  const wealthPhoto = wealthPhotoOf(String(rule?.sourceId ?? "").trim().toLowerCase(), (query ?? {}) as Record<string, unknown>);
  if (wealthPhoto) return { imageUrl: wealthPhoto.url, alt: wealthPhoto.alt, kind: "badge" };
  // Our own circular logos fill the whole disc and win over provider logos.
  const ownLogo = brandLogoFor(market.resolutionRule as Parameters<typeof brandLogoFor>[0]);
  if (ownLogo) return { imageUrl: ownLogo.url, alt: ownLogo.alt, kind: "badge" };
  if (market.assetIdentity?.logoUrl) {
    return { imageUrl: market.assetIdentity.logoUrl, alt: market.assetIdentity.name, kind: "asset" };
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
  const query = market.resolutionRule?.query as { coinId?: string; tokenSymbol?: unknown } | undefined;
  const coinId = query?.coinId?.trim().toLowerCase();
  if (coinId && COIN_TICKERS[coinId]) return COIN_TICKERS[coinId];
  // Asset Chain tokens (SHALOM, WNT, …) carry their symbol in the market's query.
  const symbol = typeof query?.tokenSymbol === "string" ? query.tokenSymbol.trim().toUpperCase() : "";
  return /^[A-Z0-9]{2,10}$/.test(symbol) ? symbol : null;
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

export type MarketCardProps = {
  market: DisplayMarket;
  /** The card's place in its list; shown as "#n" when a card has no logo, ticker or sport. */
  index: number;
  /** The same card at the "Closing soon" size (no banner, data panel or description). */
  mini?: boolean;
  liveMarketIds: Set<string>;
  settledMarketIds: Set<string>;
  /** A Regional market's latest reading, when its card shows one. */
  regionalReading?: RegionalReading;
  onOpenMarket: (market: DisplayMarket, side?: "yes" | "no") => void;
  onVerify: (market: DisplayMarket) => void;
};

export default function MarketCard({ market, index: categoryIndex, mini = false, liveMarketIds, settledMarketIds, regionalReading, onOpenMarket, onVerify }: MarketCardProps) {
  // Pools are in the active chain's USDT: 18 decimals on Asset Chain and BNB Smart Chain, 6 on Base.
  const feeDecimals = useActiveFeeDecimals();
  function formatPool(market: DisplayMarket): string {
    const people = market.participantCount ?? 0;
    const staked = market.totalStaked ? Number(formatUnits(BigInt(market.totalStaked), feeDecimals)) : 0;
    return `${formatNumber(staked, undefined, { maximumFractionDigits: 0 })} ${NETWORK.feeToken.symbol} · ${people} ${people === 1 ? "person" : "people"}`;
  }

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
  // Regional markets get a drawn banner of what they are about (rain, heat, air, waves, river, quakes, views).
  const regionalScene = !mini && !dataPanel && !matchIdentity && (market as { category?: string }).category === "Regional" ? regionalSceneOf(market) : null;
  // Community markets (owner, 13 Dec 2026): their own banner with the proposer's picture as the hero.
  const communityBanner = !mini && !dataPanel && !matchIdentity && !regionalScene && isCommunityMarket(market as Parameters<typeof isCommunityMarket>[0]);
  // Stablecoin app markets (AfriFlux, owner 14 Dec 2026): their own banner with the app's logo, or both apps' in a race.
  const appBanner = !mini && !dataPanel && !matchIdentity && !regionalScene && !communityBanner && appFlowModelOf(market.resolutionRule) !== null;
  // The banner carries the picture; the corner then shows the community or money-in mark instead of repeating it.
  const headerVisual = dataPanel || communityBanner || appBanner ? null : identityVisual;
  const accent = cardAccent(market.label);
  const look = mini ? null : cardLookOf(market.label, communityBanner || appBanner);
  // YES / NO on an open market's card open it with that side picked; otherwise they only show the split.
  const canPick = !mini && cardStatus(market, liveMarketIds, settledMarketIds) === "OPEN";
  const pickSide = (side: "yes" | "no", label: string) => canPick
    ? <button type="button" className={`market-card-pick market-card-pick-${side}`} aria-label={`Pick ${side.toUpperCase()}: ${market.question}`}
        onClick={(event) => { event.stopPropagation(); onOpenMarket(market, side); }} onKeyDown={(event) => event.stopPropagation()}>{label}</button>
    : <span className={`market-card-pick-${side}`}>{label}</span>;
  // AssetClaw Genesis markets (owner, 14 Dec 2026): the blue Genesis card, at the size of every other card.
  const genesisModel = mini ? null : genesisCardModel(market.resolutionRule as Parameters<typeof genesisCardModel>[0], (iso) =>
    formatDateParts(new Date(iso), "en-NG", { day: "numeric", month: "short", timeZone: displayTimeZone(currentSettings()) }));
  if (genesisModel) {
    const open = () => settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market);
    const status = cardStatus(market, liveMarketIds, settledMarketIds);
    return (
      <article className="genesis-card" data-kind={genesisModel.kind} key={market.id} role="button" tabIndex={0} onClick={open}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}>
        <GenesisCard model={genesisModel} market={market} status={status} closes={formatClosingDateTime(market.closesAt)}
          onPick={status !== "OPEN" ? undefined : (side) => onOpenMarket(market, side)} />
      </article>
    );
  }
  // Markets about the Asset Chain blockchain itself (owner, 25 Dec 2026): the blue Asset Chain card with its logo.
  const assetChainModel = mini ? null : assetChainCardModel(market.resolutionRule as Parameters<typeof assetChainCardModel>[0]);
  if (assetChainModel) {
    const open = () => settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market);
    const status = cardStatus(market, liveMarketIds, settledMarketIds);
    return (
      <article className="genesis-card asset-chain-card" data-kind={assetChainModel.kind} key={market.id} role="button" tabIndex={0} onClick={open}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}>
        <AssetChainCard model={assetChainModel} market={market} status={status} closes={formatClosingDateTime(market.closesAt)}
          onPick={status !== "OPEN" ? undefined : (side) => onOpenMarket(market, side)} />
      </article>
    );
  }
  if (regionalScene) {
    const open = () => settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market);
    return (
      <article className="regional-card" data-scene={regionalScene} key={market.id} role="button" tabIndex={0} onClick={open}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}>
        <RegionalCard scene={regionalScene} market={market as Parameters<typeof RegionalCard>[0]["market"]} reading={regionalReading} status={cardStatus(market, liveMarketIds, settledMarketIds)} closes={formatClosingDateTime(market.closesAt)}
          onPick={cardStatus(market, liveMarketIds, settledMarketIds) !== "OPEN" ? undefined : (side) => onOpenMarket(market, side)} />
      </article>
    );
  }
  return (
    <article
      className={`market-card market-card-compact${mini ? " market-card-mini" : ""}${matchIdentity && !mini ? " market-card-match" : ""}${accent ? " market-theme" : ""}`}
      style={accent ? ({ "--theme-accent": accent } as CSSProperties) : undefined}
      data-look={look ?? undefined}
      key={market.id}
      role="button"
      tabIndex={0}
      onClick={() => settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market)}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); settledMarketIds.has(market.id) ? onVerify(market) : onOpenMarket(market); } }}
    >
      <div className="market-card-top">
        <span className={`market-symbol market-identity-symbol${headerVisual || headerEconomicKind ? " has-image" : ""}`}>
          {dataPanel ? (
            <span style={tickerBadgeStyle} aria-hidden="true">{panelGlyph(market.label)}</span>
          ) : headerEconomicKind ? (
            <EconomicIcon kind={headerEconomicKind} />
          ) : matchIdentity ? (
            <SportIcon sport={sportKind} size={25} />
          ) : communityBanner ? (
            <Users size={22} aria-hidden="true" />
          ) : appBanner ? (
            <ArrowDownToLine size={22} aria-hidden="true" />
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
          {market.influence && <span className="market-influence-badge" title={market.influence.note}>Can be influenced</span>}
          <span className={`market-status market-status-${cardStatus(market, liveMarketIds, settledMarketIds).toLowerCase()}`}>
            {cardStatus(market, liveMarketIds, settledMarketIds)}
          </span>
        </div>
      </div>
      {matchIdentity && !mini && <MatchBanner identity={matchIdentity} />}
      {communityBanner && <CommunityBanner market={market as Parameters<typeof CommunityBanner>[0]["market"]} />}
      {appBanner && <AppFlowBanner market={market as Parameters<typeof AppFlowBanner>[0]["market"]} />}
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
      {!mini && <p className="market-card-decided">{decidedByLine(market.resolutionRule?.sourceId)}</p>}
      {!mini && removalLine(market.decidedAt, market.closesAt) && <p className="market-card-decided market-card-removal">{removalLine(market.decidedAt, market.closesAt)}</p>}
      {market.oddsYes !== null && market.oddsYes !== undefined && !settledMarketIds.has(market.id) && (
        <div className="market-card-odds" aria-label={`${market.oddsYes}% of the pool on YES, ${100 - market.oddsYes}% on NO`}>
          <div className="market-card-odds-labels">
            {pickSide("yes", `YES ${oddsLabel(market.oddsYes, currentSettings().oddsFormat)}`)}
            <span>{formatPool(market)}</span>
            {pickSide("no", `NO ${oddsLabel(100 - market.oddsYes, currentSettings().oddsFormat)}`)}
          </div>
          <div className="market-card-odds-bar"><span style={{ width: `${Math.max(3, market.oddsYes)}%` }} /></div>
        </div>
      )}
      <div className="market-card-footline">
        <span className="market-card-closes">{formatClosingDateTime(market.closesAt)}</span>
      </div>
    </article>
  );
}
