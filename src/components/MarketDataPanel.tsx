import { useEffect, useId, useState, type ReactNode } from "react";
import { targetChart, targetComparison, TARGET_CHART_HEIGHT, TARGET_CHART_WIDTH, type TargetChart, type TargetComparison } from "../utils/targetChart";
import "./MarketDataPanel.css";
import { API_BASE_URL } from "../config/env";
import {
  binanceCandlesUrlFor, coinbaseCandlesUrlFor, exchangeMarketFor, parseBinanceCandles, parseCoinbaseCandles,
  type ExchangeMarket, type FeedSource,
} from "../utils/priceFeed";
import { formatTiny } from "../utils/tinyNumber";
import { nameInitials } from "../utils/initials";
import { formatNumber } from "../utils/intlCache";
import { rwaPanelLabels, type RwaPanelLabels } from "../utils/rwaPanelLabels";
import { sourcePanelLabels, type SourcePanelLabels } from "../utils/dataPanelLabels";
import { wealthPanelOf } from "../utils/wealthPanel";

/** The parts of a market the panel reads. Kept structural so it works with the page's own market type. */
export type PanelMarket = {
  label: string;
  question?: string;
  resolutionRule?: {
    sourceId?: string;
    metric?: string;
    comparison?: string;
    targetValue?: number;
    currency?: string;
    query?: unknown;
  };
  assetIdentity?: { name: string; logoUrl: string } | null;
};

type Snapshot = { value: number };

export type DataPanelModel = {
  tag: string;
  source: string;
  title: string;
  subtitle: string;
  accent: string;
  /** The big number: the value at listing when known, otherwise the target. */
  headline: { label: string; value: string };
  /**
   * Where to get the card's chart: the last day of real data from our server (cached there). The chart and its
   * 24h change come only from here, never from figures saved when the market was listed, so a card never shows a
   * frozen or made-up chart. Without it (or when the server has no data) the card shows no chart.
   */
  trendQuery?: string;
  /** An AssetClaw token's live chart from our server: one price every 30 seconds over the last hour. */
  liveQuery?: string;
  /** How far back the server's chart reaches, when not the last day ("7d": RWA and Economics, from Asset Oracle Data). */
  trendWindow?: "7d";
  /**
   * Coins that trade on Coinbase and Binance: the chart is the last hour of 1-minute prices read live from the
   * exchanges, the same feed as Quick Rounds, refreshed every minute. The server's chart is used only if both fail.
   */
  exchange?: ExchangeMarket;
  /** A layout of its own: "wealth" keeps the person's name on one line beside their photo (26 Dec 2026). */
  variant?: "wealth";
  /** Formats a live value (the price now) the same way as the rest of the card. */
  formatValue: (value: number) => string;
  /** The value at listing, when known: the card then shows the price now as its big number. */
  listingValue?: number;
  /** True when the big number is the value at listing, so the target is not the headline. */
  listingHeadline?: boolean;
  /**
   * The target as a number in the chart's own unit, with the market's comparison, when the card can draw it on its
   * chart (not for volume or trades markets, whose chart is the token's price, nor a median move with no listing).
   */
  chartTarget?: { value: number; comparison: TargetComparison };
  targetText: string;
  /** The label over the live figure, when it is not the market's own figure ("Price now" on a volume card). */
  nowLabel?: string;
};

const ACCENTS = { digital: "#12D9F5", rwa: "#2FD98A", economics: "#F5B93A" } as const;

const CURRENCY_NAMES: Record<string, string> = {
  NGN: "Naira", GHS: "Cedi", ZAR: "Rand", KES: "Shilling", USD: "US Dollar", EUR: "Euro", GBP: "Pound",
};

const FRED_SERIES: Record<string, { title: string; tag: string; kind: "percent" | "usd" | "plain" }> = {
  DGS10: { title: "10-Year Treasury Yield", tag: "YIELD", kind: "percent" },
  DFF: { title: "Fed Funds Rate", tag: "RATE", kind: "percent" },
  DCOILWTICO: { title: "WTI Crude Oil", tag: "OIL PRICE", kind: "usd" },
  DCOILBRENTEU: { title: "Brent Crude Oil", tag: "OIL PRICE", kind: "usd" },
  VIXCLS: { title: "VIX Volatility Index", tag: "VOLATILITY", kind: "plain" },
};

const COUNTRY_NAMES: Record<string, string> = {
  NGA: "Nigeria", NG: "Nigeria", GHA: "Ghana", GH: "Ghana", KEN: "Kenya", KE: "Kenya",
  ZAF: "South Africa", ZA: "South Africa", USA: "United States", US: "United States", GBR: "United Kingdom", GB: "United Kingdom",
};

/** Plain names for the World Bank indicators, so a card never shows a raw code such as FP.CPI.TOTL.ZG. */
const WORLD_BANK_INDICATORS: Record<string, { title: string; subtitle: string; kind: "percent" | "usd" | "plain" }> = {
  "FP.CPI.TOTL.ZG": { title: "inflation rate", subtitle: "Yearly change in consumer prices", kind: "percent" },
  "NY.GDP.MKTP.KD.ZG": { title: "economic growth", subtitle: "Yearly growth of the economy (GDP)", kind: "percent" },
  "SL.UEM.TOTL.ZS": { title: "unemployment rate", subtitle: "Share of people without work", kind: "percent" },
  "NY.GDP.PCAP.CD": { title: "income per person", subtitle: "GDP per person, in US dollars", kind: "usd" },
  "NY.GDP.MKTP.CD": { title: "economy size", subtitle: "Total GDP, in US dollars", kind: "usd" },
  "FR.INR.RINR": { title: "real interest rate", subtitle: "Interest rate after inflation", kind: "percent" },
  "GC.DOD.TOTL.GD.ZS": { title: "government debt", subtitle: "Share of the economy (GDP)", kind: "percent" },
  "BX.TRF.PWKR.DT.GD.ZS": { title: "money sent home", subtitle: "Remittances as a share of GDP", kind: "percent" },
};

const SOURCE_LABELS: Record<string, string> = {
  coingecko: "COINGECKO", coinmarketcap: "COINMARKETCAP", "coinmarketcap-rwa": "COINMARKETCAP", rwapipe: "RWA PIPE",
  mansa: "MANSA MARKETS", ngnmarket: "NGN MARKET", "official-release": "OFFICIAL SOURCE", assetchain: "ASSET CHAIN", assetclaw: "ASSETCLAW", defillama: "DEFILLAMA", fred: "FRED", exchangerate: "EXCHANGERATE-API", "world-bank": "WORLD BANK",
};

/** Display names for Asset Chain tokens read from AssetClaw. */
const ASSET_CHAIN_TOKEN_NAMES: Record<string, string> = { SHALOM: "Shalom", WNT: "Wicrypt" };

/** Providers whose card chart comes from Asset Oracle Data's stored readings (see the server's /public/trend). */
const FEED_CHART_SOURCES = new Set(["defillama", "exchangerate", "fred", "world-bank"]);

const COMPARISON_TEXT: Record<string, string> = {
  ABOVE: "above", AT_LEAST: "at least", BELOW: "below", EQUALS: "equal to",
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function readSnapshot(query: Record<string, unknown>): Snapshot | null {
  const raw = asRecord(query.snapshot);
  if (typeof raw.value !== "number" || !Number.isFinite(raw.value)) return null;
  return { value: raw.value };
}

function usd(value: number, alwaysCompact: boolean): string {
  const abs = Math.abs(value);
  if (abs >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6 && (alwaysCompact || abs >= 1e8)) return `$${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1000) return `$${formatNumber(value, "en-US", { maximumFractionDigits: 0 })}`;
  if (abs >= 1) return `$${formatNumber(value, "en-US", { maximumFractionDigits: 2 })}`;
  const tiny = formatTiny(value, 4);
  if (tiny) return `$${tiny}`;
  return `$${formatNumber(value, "en-US", { maximumSignificantDigits: 4 })}`;
}

function plainNumber(value: number): string {
  const tiny = formatTiny(value, 5);
  if (tiny) return tiny;
  return Math.abs(value) >= 100
    ? formatNumber(value, "en-US", { maximumFractionDigits: 2 })
    : formatNumber(value, "en-US", { maximumSignificantDigits: 5 });
}

function titleFromSlug(slug: string): string {
  return slug.split(/[-_]+/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}

/**
 * Works out what the data panel shows for a Digital Assets, RWA or Economics market, or null for any other
 * market. The words and the listing value come from the market's saved data; the chart is fetched live (trendQuery).
 */
export function getDataPanelModel(market: PanelMarket): DataPanelModel | null {
  const label = market.label.trim().toLowerCase();
  const kind: keyof typeof ACCENTS | null =
    label.includes("digital") || label.includes("crypto") ? "digital"
      : label.includes("rwa") || label.includes("real-world") || label.includes("real world") ? "rwa"
        : label.includes("economic") ? "economics"
          : null;
  const rule = market.resolutionRule;
  if (!kind || !rule || typeof rule.targetValue !== "number" || !Number.isFinite(rule.targetValue)) return null;

  const query = asRecord(rule.query);
  const source = (rule.sourceId ?? "").trim().toLowerCase();
  const metric = (rule.metric ?? "").trim();
  const snapshot = readSnapshot(query);
  const series = typeof query.seriesId === "string" ? query.seriesId.trim().toUpperCase() : "";
  const fred = FRED_SERIES[series];

  // RWA > Wealth (owner, 26 Dec 2026): the person's name, initials and the week's line, read from Forbes. The market's
  // own target (1) is only its YES/NO outcome, so it is never shown, and there is no chart (no free net-worth feed).
  const wealth = wealthPanelOf(source, query);
  if (wealth) return { ...wealth, accent: ACCENTS[kind] };

  let tag = "DATA";
  let title = market.assetIdentity?.name ?? "";
  let subtitle = "";
  let format: (value: number) => string = plainNumber;

  // CoinMarketCap, FRED, RWA Pipe and official releases (owner, 29 Dec 2026): src/utils/dataPanelLabels.ts.
  const rwaLabels: (RwaPanelLabels & { headline?: SourcePanelLabels["headline"] }) | null =
    rwaPanelLabels(source, metric, query) ?? sourcePanelLabels(source, metric, query, market.question ?? "");
  if (rwaLabels) {
    // Yield rates, fuel prices and African stocks (owner, 28 Dec 2026): names and units in src/utils/rwaPanelLabels.ts.
    tag = rwaLabels.tag;
    title = rwaLabels.title;
    subtitle = rwaLabels.subtitle;
    if (rwaLabels.format) format = rwaLabels.format;
  } else if (source === "coingecko") {
    const coinId = typeof query.coinId === "string" ? query.coinId : "";
    title ||= titleFromSlug(coinId) || "Digital asset";
    if (/market_cap/.test(metric)) {
      tag = "MARKET CAP";
      subtitle = "Market capitalisation in US dollars";
      format = (value) => usd(value, true);
    } else if (/circulating_supply/.test(metric)) {
      // Stablecoin supply markets (owner, 29 Dec 2026): a count of tokens, not a price, so no dollar sign.
      tag = "SUPPLY";
      subtitle = "Tokens in circulation";
      format = (value) => usd(value, true).replace("$", "");
    } else if (/total_volume/.test(metric)) {
      tag = "24H VOLUME";
      subtitle = "Trading volume over 24 hours, in US dollars";
      format = (value) => usd(value, true);
    } else {
      // A price in bitcoin, ether or gold is shown in that unit (its chart is drawn in the same unit).
      const unit = /\.(btc|eth|xau)$/i.exec(metric)?.[1]?.toUpperCase();
      tag = "PRICE";
      subtitle = unit ? `Price in ${unit === "BTC" ? "bitcoin" : unit === "ETH" ? "ether" : "gold (troy ounces)"}` : "Price in US dollars";
      format = unit ? (value) => `${formatTiny(value, 5) ?? formatNumber(value, "en-US", { maximumSignificantDigits: 5 })} ${unit}` : (value) => usd(value, false);
    }
  } else if (source === "assetchain") {
    const symbol = typeof query.tokenSymbol === "string" ? query.tokenSymbol : "";
    title ||= symbol || "Asset Chain token";
    if (metric === "total_supply") {
      tag = "SUPPLY";
      subtitle = "Total supply on Asset Chain";
    } else {
      tag = "TRANSFERS";
      subtitle = "Token transfers in 24 hours · Asset Chain";
    }
  } else if (source === "assetclaw") {
    const symbol = typeof query.tokenSymbol === "string" ? query.tokenSymbol : "";
    const nftSales = metric === "nft_sales_7d" || metric === "nft_sales_24h";
    title ||= nftSales ? "AssetClaw Genesis 625" : ASSET_CHAIN_TOKEN_NAMES[symbol.toUpperCase()] ?? (symbol || "Asset Chain token");
    if (nftSales) {
      // NFT sales are a count of sales, not a price.
      tag = "NFT SALES";
      subtitle = `NFTs sold in ${metric === "nft_sales_24h" ? "24 hours" : "7 days"} · AssetClaw`;
      format = (value) => formatNumber(Math.round(value));
    } else if (metric === "median_price_change_24h_pct") {
      tag = "MEDIAN PRICE";
      subtitle = "24-hour median price · Asset Chain Swap";
      format = (value) => usd(value, false);
    } else if (metric === "volume_change_24h_pct" || metric === "trades_change_24h_pct") {
      // Owner's report (14 Dec 2026): these cards read "PRICE · Target above $0" with no chart, so they looked like a
      // second copy of the median-price card. They now say what they count and draw the token's live price chart.
      tag = metric === "volume_change_24h_pct" ? "VOLUME" : "TRADES";
      subtitle = `${metric === "volume_change_24h_pct" ? "Trading volume" : "Number of trades"} vs last 24 hours · Asset Chain Swap`;
      format = (value) => usd(value, false);
    } else {
      tag = metric === "holders" ? "HOLDERS" : metric === "liquidity_usd" ? "LIQUIDITY" : metric === "volume_24h_usd" ? "24H VOLUME" : metric === "market_cap_usd" ? "MARKET CAP" : "PRICE";
      subtitle = "Live figure · Asset Chain Swap";
      if (metric !== "holders") format = (value) => usd(value, metric !== "price_usd");
    }
  } else if (source === "defillama") {
    const protocol = typeof query.protocol === "string" ? query.protocol : "";
    if (metric === "price") {
      tag = "PRICE";
      subtitle = "Token price";
      format = (value) => usd(value, false);
    } else if (metric === "rwa_total_tvl") {
      tag = "TOTAL TVL";
      subtitle = "All tracked RWA";
      format = (value) => usd(value, true);
    } else {
      tag = "TVL";
      subtitle = "Total value locked";
      format = (value) => usd(value, true);
    }
    title ||= protocol ? titleFromSlug(protocol) : "RWA";
  } else if (source === "exchangerate") {
    const base = typeof query.base === "string" ? query.base : "";
    const quote = typeof query.quote === "string" ? query.quote : "";
    tag = "FX RATE";
    title = `${base} → ${CURRENCY_NAMES[quote] ?? quote}`;
    subtitle = `${base}/${quote} · daily rate`;
    format = (value) => formatTiny(value) ?? formatNumber(value, "en-US", { maximumFractionDigits: value < 1 ? 6 : 4 });
  } else if (source === "fred") {
    tag = fred?.tag ?? "MACRO";
    title = fred?.title ?? (series || "Economic series");
    subtitle = "Daily series";
    if (fred?.kind === "percent") format = (value) => `${value.toFixed(2)}%`;
    else if (fred?.kind === "usd") format = (value) => `$${value.toFixed(2)}`;
  } else if (source === "world-bank") {
    const indicatorCode = typeof query.indicator === "string" ? query.indicator.trim().toUpperCase() : "";
    const countryCode = typeof query.country === "string" ? query.country.trim().toUpperCase() : "";
    const country = COUNTRY_NAMES[countryCode] ?? "";
    const known = WORLD_BANK_INDICATORS[indicatorCode];
    // An unknown code is never shown; a ".ZG" or ".ZS" ending still tells us it is a percentage.
    const valueKind = known?.kind ?? (/\.(ZG|ZS)$/.test(indicatorCode) ? "percent" : "plain");
    tag = "ECONOMY";
    title = known ? `${country ? `${country} ` : ""}${known.title}` : country ? `${country} economy` : "Economic data";
    subtitle = known?.subtitle ?? "Official yearly figure";
    if (valueKind === "percent") format = (value) => `${value.toFixed(2)}%`;
    else if (valueKind === "usd") format = (value) => usd(value, false);
  } else {
    title ||= "Market data";
  }

  // A median-price market's target is a percentage move from the listing median; on the card it becomes a price.
  const medianMove = source === "assetclaw" && metric === "median_price_change_24h_pct";
  // Volume and trades markets compare two days in percent; their chart and "Price now" are the token's price.
  const activityMove = source === "assetclaw" && (metric === "volume_change_24h_pct" || metric === "trades_change_24h_pct");
  const target = medianMove && snapshot ? snapshot.value * (1 + rule.targetValue / 100) : rule.targetValue;
  const comparison = COMPARISON_TEXT[rule.comparison ?? ""] ?? "";
  const targetText = medianMove && !snapshot
    ? `${rule.targetValue > 0 ? "+" : ""}${rule.targetValue}% vs last 24h median`
    : activityMove
      ? `${rule.targetValue > 0 ? "+" : ""}${rule.targetValue}% vs last 24h`
      : format(target);
  const model: DataPanelModel = {
    tag,
    source: (rwaLabels as { source?: string } | null)?.source || (SOURCE_LABELS[source] ?? source.toUpperCase()),
    title,
    subtitle,
    accent: ACCENTS[kind],
    formatValue: format,
    ...(snapshot ? { listingValue: snapshot.value } : {}),
    ...(source === "coingecko" && typeof query.coinId === "string" && exchangeMarketFor(query.coinId, metric)
      ? { exchange: exchangeMarketFor(query.coinId, metric)! }
      : {}),
    ...(source === "coingecko" && typeof query.coinId === "string" && query.coinId
      ? { trendQuery: new URLSearchParams({ source, coinId: query.coinId, metric }).toString() }
      // The AssetClaw chart is the token's own price: its price, volume and trades markets draw it (not NFT sales).
      : source === "assetclaw" && (metric === "median_price_change_24h_pct" || metric === "price_usd" || activityMove) && typeof query.tokenAddress === "string" && query.tokenAddress
        ? {
          trendQuery: new URLSearchParams({ source, token: query.tokenAddress }).toString(),
          liveQuery: new URLSearchParams({ source, token: query.tokenAddress }).toString(),
        }
        : {}),
    headline: snapshot && !activityMove
      ? { label: medianMove ? "Median at listing" : "At listing", value: format(snapshot.value) }
      : { label: comparison ? `Target · ${comparison}` : "Target", value: targetText },
    targetText,
    ...(activityMove ? { nowLabel: "Price now" } : {}),
  };

  if (snapshot && !activityMove) model.listingHeadline = true;
  // A race, a rank or an official yes-or-no answer has no figure to show: the card says what makes it YES.
  if (rwaLabels?.headline && !snapshot) model.headline = rwaLabels.headline;
  // RWA and Economics charts (owner, 24 Dec 2026): the last week of the readings Asset Oracle Data keeps for the same
  // figure. The server matches the market's provider, figure and query to one of its feeds; with no match, no chart.
  if (!model.trendQuery && FEED_CHART_SOURCES.has(source) && rule.metric) {
    const params = new URLSearchParams({ source: "feed", sourceId: source, metric: rule.metric.trim() });
    for (const [key, value] of Object.entries(query)) if (typeof value === "string") params.set(`q.${key}`, value);
    model.trendQuery = params.toString();
    model.trendWindow = "7d";
  }
  const chartComparison = targetComparison(rule.comparison);
  if (chartComparison && !activityMove && !(medianMove && !snapshot) && Number.isFinite(target)) {
    model.chartTarget = { value: target, comparison: chartComparison };
  }
  return model;
}

const trendRequests = new Map<string, { at: number; value: Promise<number[] | null> }>();
/** The server refreshes its charts every hour, so a card asks again after a few minutes, not once per visit. */
const TREND_REFRESH_MS = 5 * 60_000;
/** How often an exchange card reads its prices again, like the Quick Rounds chart's fallback. */
export const LIVE_REFRESH_MS = 60_000;

/**
 * The last day of a market's data from our server (CoinGecko with our key, or AssetClaw), cached there. Cards of the
 * same series share one request. Null when there is none.
 */
function fetchTrend(trendQuery: string): Promise<number[] | null> {
  const known = trendRequests.get(trendQuery);
  if (known && Date.now() - known.at < TREND_REFRESH_MS) return known.value;
  const request = fetch(`${API_BASE_URL}/api/markets/public/trend?${trendQuery}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { trend?: unknown } | null) => {
      const values = Array.isArray(data?.trend)
        ? (data.trend as unknown[]).filter((value): value is number => typeof value === "number" && Number.isFinite(value))
        : [];
      return values.length >= 2 ? values : null;
    })
    .catch(() => null);
  trendRequests.set(trendQuery, { at: Date.now(), value: request });
  // A failed request may be tried again by the next card.
  void request.then((result) => { if (!result) trendRequests.delete(trendQuery); });
  return request;
}

/** Owner's request (14 Dec 2026): AssetClaw token cards change every 30 seconds, like a live crypto card. */
export const ASSETCLAW_LIVE_REFRESH_MS = 30_000;
const serverLiveRequests = new Map<string, { at: number; value: Promise<number[] | null> }>();

/** The last hour of an AssetClaw token's US dollar price from our server, one point every 30 seconds. */
function fetchServerLive(liveQuery: string): Promise<number[] | null> {
  const known = serverLiveRequests.get(liveQuery);
  if (known && Date.now() - known.at < ASSETCLAW_LIVE_REFRESH_MS - 5_000) return known.value;
  const request = fetch(`${API_BASE_URL}/api/markets/public/live?${liveQuery}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { trend?: unknown } | null) => {
      const values = Array.isArray(data?.trend)
        ? (data.trend as unknown[]).filter((value): value is number => typeof value === "number" && Number.isFinite(value))
        : [];
      return values.length >= 2 ? values : null;
    })
    .catch(() => null);
  serverLiveRequests.set(liveQuery, { at: Date.now(), value: request });
  void request.then((result) => { if (!result) serverLiveRequests.delete(liveQuery); });
  return request;
}

const liveRequests = new Map<string, { at: number; value: Promise<LiveTrend | null> }>();
type LiveTrend = { values: number[]; source: FeedSource };

/**
 * The last hour of 1-minute closing prices from Coinbase, or Binance if Coinbase can't be reached: the same public
 * prices Quick Rounds shows. Cards of the same coin share one request a minute. Null when neither answers.
 */
function fetchLiveTrend(market: ExchangeMarket): Promise<LiveTrend | null> {
  const key = market.coinbase;
  const known = liveRequests.get(key);
  if (known && Date.now() - known.at < LIVE_REFRESH_MS - 5_000) return known.value;
  const read = async (from: FeedSource): Promise<LiveTrend | null> => {
    const response = await fetch(from === "Coinbase" ? coinbaseCandlesUrlFor(market.coinbase) : binanceCandlesUrlFor(market.binance), { cache: "no-store" });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const candles = from === "Coinbase" ? parseCoinbaseCandles(body) : parseBinanceCandles(body);
    return candles.length >= 2 ? { values: candles.map((candle) => candle.close), source: from } : null;
  };
  const request = read("Coinbase").catch(() => null)
    .then((result) => result ?? read("Binance").catch(() => null));
  liveRequests.set(key, { at: Date.now(), value: request });
  void request.then((result) => { if (!result) liveRequests.delete(key); });
  return request;
}

/** Pure: how much a day of values moved, first to last, in percent; undefined when it cannot be worked out. */
export function trendChangePercent(values: readonly number[]): number | undefined {
  if (values.length < 2 || !(values[0] > 0)) return undefined;
  return ((values[values.length - 1] - values[0]) / values[0]) * 100;
}

function Sparkline({ values, color, label }: { values: number[]; color: string; label: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const step = 300 / (values.length - 1);
  const points = values.map((value, index) => `${(index * step).toFixed(1)} ${(range === 0 ? 23 : 42 - ((value - min) / range) * 38).toFixed(1)}`);
  const line = `M${points.join(" L")}`;
  return (
    <svg className="data-panel-spark" viewBox="0 0 300 46" preserveAspectRatio="none" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.4" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L300 46 L0 46Z`} fill={`url(#${uid}-fill)`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The mini chart: price line, dashed target line, open start dot and a live dot coloured for the side ahead. */
function TargetChartView({ chart, color, targetText, openedText, label }: {
  chart: TargetChart; color: string; targetText: string; openedText: string | null; label: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const h = TARGET_CHART_HEIGHT;
  const pct = (y: number) => `${((y / h) * 100).toFixed(2)}%`;
  // The target's label sits under the dashed line in the top half of the chart and over it in the bottom half.
  const labelStyle = chart.targetY < h / 2 ? { top: `calc(${pct(chart.targetY)} + 3px)` } : { bottom: `calc(${pct(h - chart.targetY)} + 3px)` };
  const leader = chart.leader;
  return (
    <div className="data-panel-target-chart">
      <div className="data-panel-target-plot">
        <svg viewBox={`0 0 ${TARGET_CHART_WIDTH} ${h}`} preserveAspectRatio="none" role="img" aria-label={label}>
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.35" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={chart.area} fill={`url(#${uid}-fill)`} />
          <path d={chart.line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <line className="data-panel-target-line" x1="0" x2={TARGET_CHART_WIDTH} y1={chart.targetY} y2={chart.targetY} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="data-panel-target-start" style={{ top: pct(chart.startY) }} aria-hidden="true" />
        <span className={`data-panel-target-live${leader ? ` is-${leader}` : ""}`} style={{ top: pct(chart.endY) }} aria-hidden="true" />
        <span className="data-panel-target-label" style={labelStyle}>Target {targetText}</span>
      </div>
      {(openedText || leader) && (
        <div className="data-panel-target-foot">
          <span>{openedText ? `Opened ${openedText}` : ""}</span>
          {leader && <b className={`is-${leader}`}>{leader === "yes" ? "Yes ahead now" : "No ahead now"}</b>}
        </div>
      )}
    </div>
  );
}

type PanelProps = {
  model: DataPanelModel;
  /** The logo or flag, when there is one. */
  imageUrl?: string;
  imageAlt?: string;
  imageKind?: "asset" | "flag" | "badge";
  /** A drawn icon (Economics), used instead of an image. */
  icon?: ReactNode;
  /** Shown when there is no image, or it fails to load. */
  fallbackText?: string;
};

/** The data panel for Digital Assets, RWA and Economics market cards. */
export default function MarketDataPanel({ model, imageUrl, imageAlt, imageKind = "asset", icon, fallbackText }: PanelProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [fetchedTrend, setFetchedTrend] = useState<{ values: number[]; window: "1h" | "24h" | "7d"; from: string } | null>(null);
  const exchangeKey = model.exchange?.coinbase;
  useEffect(() => {
    setFetchedTrend(null);
    if (!model.trendQuery && !model.exchange && !model.liveQuery) return;
    let cancelled = false;
    const load = async () => {
      // Live exchange prices first (as in Quick Rounds); the server's chart only when the exchanges don't answer.
      const live = model.exchange ? await fetchLiveTrend(model.exchange) : null;
      if (cancelled) return;
      if (live) { setFetchedTrend({ values: live.values, window: "1h", from: live.source }); return; }
      const serverLive = model.liveQuery ? await fetchServerLive(model.liveQuery) : null;
      if (cancelled) return;
      if (serverLive) { setFetchedTrend({ values: serverLive, window: "1h", from: model.source }); return; }
      const day = model.trendQuery ? await fetchTrend(model.trendQuery) : null;
      if (!cancelled && day) setFetchedTrend({ values: day, window: model.trendWindow ?? "24h", from: model.source });
    };
    void load();
    const every = model.exchange ? LIVE_REFRESH_MS : model.liveQuery ? ASSETCLAW_LIVE_REFRESH_MS : TREND_REFRESH_MS;
    const timer = window.setInterval(() => { void load(); }, every);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [model.trendQuery, model.liveQuery, exchangeKey]); // the exchange market is identified by its Coinbase pair
  const trend = fetchedTrend?.values;
  // The change comes from the same real data the chart draws, over the window it covers.
  const change = trend ? trendChangePercent(trend) : undefined;
  const up = (change ?? 0) >= 0;
  const now = trend?.[trend.length - 1];
  // With a chart the big number is the latest real value. When the headline was the target, the target moves to a line
  // under the chart (an AssetClaw token whose listing median could not be read). A card with a listing value shows no
  // price bar under the chart (owner, 24 Dec 2026): the question already names the target.
  const showNow = now !== undefined;
  // Mini chart, version 3 (owner, 24 Dec 2026): the chart carries the target as a dashed line, so the card needs
  // no separate target line under it.
  const chart = trend && model.chartTarget ? targetChart(trend, model.chartTarget.value, model.chartTarget.comparison) : null;
  const targetLine = showNow && !chart && !model.listingHeadline ? model.headline : null;
  const headline = showNow ? { label: model.nowLabel ?? "Now", value: model.formatValue(now) } : model.headline;
  return (
    <div className={`data-panel${model.variant ? ` is-${model.variant}` : ""}`} style={{ ["--panel-accent" as string]: model.accent }}>
      <div className="data-panel-head">
        <span className="data-panel-tag">{model.tag}</span>
        <span className="data-panel-source">{fetchedTrend?.window === "1h" ? `LIVE · ${fetchedTrend.from.toUpperCase()}` : model.source}</span>
      </div>
      <div className="data-panel-identity">
        <span className={`data-panel-disc${icon ? " is-icon" : ""}${imageKind === "flag" ? " is-flag" : ""}${imageKind === "badge" ? " is-badge" : ""}`}>
          {icon ? icon : imageUrl && !imageFailed ? (
            <img src={imageUrl} alt={imageAlt ?? model.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
          ) : (
            <span className="data-panel-initials" aria-hidden="true">{fallbackText ?? nameInitials(model.title)}</span>
          )}
        </span>
        <span className="data-panel-names">
          <strong>{model.title}</strong>
          {model.subtitle && <span>{model.subtitle}</span>}
        </span>
        <span className="data-panel-value">
          <small>{headline.label}</small>
          <strong>{headline.value}</strong>
          {change !== undefined && (
            <span className={`data-panel-change ${up ? "is-up" : "is-down"}`}>
              {up ? "▲" : "▼"} {Math.abs(change).toFixed(fetchedTrend?.window === "1h" ? 2 : 1)}% {fetchedTrend?.window}
            </span>
          )}
        </span>
      </div>
      {chart && model.chartTarget && (
        <TargetChartView
          chart={chart}
          color={up ? "#46e39a" : "#ff7a8e"}
          targetText={model.formatValue(model.chartTarget.value)}
          openedText={model.listingValue !== undefined && model.listingHeadline ? model.formatValue(model.listingValue) : null}
          label={`${model.title}: ${fetchedTrend?.window === "1h" ? "last hour, live from" : fetchedTrend?.window === "7d" ? "last 7 days, from" : "last 24 hours, from"} ${fetchedTrend?.from}, with the target ${model.formatValue(model.chartTarget.value)}`}
        />
      )}
      {trend && !chart && (
        <Sparkline
          values={trend}
          color={up ? "#46e39a" : "#ff7a8e"}
          label={`${model.title}: last ${fetchedTrend?.window === "1h" ? "hour, live from" : fetchedTrend?.window === "7d" ? "7 days, from" : "24 hours, from"} ${fetchedTrend?.from}`}
        />
      )}
      {targetLine && (
        <div className="data-panel-gauge-labels">
          <span>{targetLine.label} <b>{targetLine.value}</b></span>
        </div>
      )}
    </div>
  );
}
