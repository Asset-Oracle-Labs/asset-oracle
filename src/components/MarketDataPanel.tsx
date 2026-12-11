import { useEffect, useId, useState, type ReactNode } from "react";
import "./MarketDataPanel.css";
import { API_BASE_URL } from "../config/env";

/** The parts of a market the panel reads. Kept structural so it works with the page's own market type. */
export type PanelMarket = {
  label: string;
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
  gauge?: {
    nowPos: number;
    targetPos: number;
    nowText: string;
    targetText: string;
  };
  targetText: string;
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
  coingecko: "COINGECKO", assetchain: "ASSET CHAIN", assetclaw: "ASSETCLAW", defillama: "DEFILLAMA", fred: "FRED", exchangerate: "EXCHANGERATE-API", "world-bank": "WORLD BANK",
};

/** Display names for Asset Chain tokens read from AssetClaw. */
const ASSET_CHAIN_TOKEN_NAMES: Record<string, string> = { SHALOM: "Shalom", WNT: "Wicrypt" };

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
  if (abs >= 1000) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (abs >= 1) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `$${value.toLocaleString("en-US", { maximumSignificantDigits: 4 })}`;
}

function plainNumber(value: number): string {
  return Math.abs(value) >= 100
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : value.toLocaleString("en-US", { maximumSignificantDigits: 5 });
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

  let tag = "DATA";
  let title = market.assetIdentity?.name ?? "";
  let subtitle = "";
  let format: (value: number) => string = plainNumber;

  if (source === "coingecko") {
    const coinId = typeof query.coinId === "string" ? query.coinId : "";
    title ||= titleFromSlug(coinId) || "Digital asset";
    if (/market_cap/.test(metric)) {
      tag = "MARKET CAP";
      subtitle = "Market capitalisation in US dollars";
      format = (value) => usd(value, true);
    } else if (/total_volume/.test(metric)) {
      tag = "24H VOLUME";
      subtitle = "Trading volume over 24 hours, in US dollars";
      format = (value) => usd(value, true);
    } else {
      // A price in bitcoin, ether or gold is shown in that unit (its chart is drawn in the same unit).
      const unit = /\.(btc|eth|xau)$/i.exec(metric)?.[1]?.toUpperCase();
      tag = "PRICE";
      subtitle = unit ? `Price in ${unit === "BTC" ? "bitcoin" : unit === "ETH" ? "ether" : "gold (troy ounces)"}` : "Price in US dollars";
      format = unit ? (value) => `${value.toLocaleString("en-US", { maximumSignificantDigits: 5 })} ${unit}` : (value) => usd(value, false);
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
    title ||= metric === "nft_sales_7d" ? "AssetClaw Genesis 625" : ASSET_CHAIN_TOKEN_NAMES[symbol.toUpperCase()] ?? (symbol || "Asset Chain token");
    if (metric === "nft_sales_7d") {
      // NFT sales are a count of sales, not a price.
      tag = "NFT SALES";
      subtitle = "NFTs sold in 7 days · AssetClaw";
      format = (value) => Math.round(value).toLocaleString();
    } else if (metric === "median_price_change_24h_pct") {
      tag = "MEDIAN PRICE";
      subtitle = "24-hour median price · Asset Chain Swap";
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
    format = (value) => value.toLocaleString("en-US", { maximumFractionDigits: value < 1 ? 6 : 4 });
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
  const target = medianMove && snapshot ? snapshot.value * (1 + rule.targetValue / 100) : rule.targetValue;
  const comparison = COMPARISON_TEXT[rule.comparison ?? ""] ?? "";
  const targetText = medianMove && !snapshot
    ? `${rule.targetValue > 0 ? "+" : ""}${rule.targetValue}% vs last 24h median`
    : format(target);
  const model: DataPanelModel = {
    tag,
    source: SOURCE_LABELS[source] ?? source.toUpperCase(),
    title,
    subtitle,
    accent: ACCENTS[kind],
    ...(source === "coingecko" && typeof query.coinId === "string" && query.coinId
      ? { trendQuery: new URLSearchParams({ source, coinId: query.coinId, metric }).toString() }
      // The AssetClaw chart is the token's own price, so only its price markets draw it (not volume, trades or NFT sales).
      : source === "assetclaw" && (metric === "median_price_change_24h_pct" || metric === "price_usd") && typeof query.tokenAddress === "string" && query.tokenAddress
        ? { trendQuery: new URLSearchParams({ source, token: query.tokenAddress }).toString() }
        : {}),
    headline: snapshot
      ? { label: medianMove ? "Median at listing" : "At listing", value: format(snapshot.value) }
      : { label: comparison ? `Target · ${comparison}` : "Target", value: targetText },
    targetText,
  };

  if (snapshot) {
    // The track is as wide as the gap on either side of the two values, so "now" and the target sit apart.
    const gap = Math.abs(target - snapshot.value);
    const low = Math.min(target, snapshot.value) - gap;
    const high = Math.max(target, snapshot.value) + gap;
    const position = (value: number) => (gap === 0 ? 50 : ((value - low) / (high - low)) * 100);
    const delta = snapshot.value !== 0 ? ((target - snapshot.value) / Math.abs(snapshot.value)) * 100 : null;
    model.gauge = {
      nowPos: position(snapshot.value),
      targetPos: position(target),
      nowText: format(snapshot.value),
      targetText: delta === null ? targetText : `${targetText} (${delta >= 0 ? "+" : ""}${delta.toFixed(1)}%)`,
    };
  }
  return model;
}

const trendRequests = new Map<string, Promise<number[] | null>>();

/**
 * The last day of a market's data from our server (CoinGecko with our key, or AssetClaw), cached there and asked for
 * once per series per visit. Null when there is none.
 */
function fetchTrend(trendQuery: string): Promise<number[] | null> {
  const known = trendRequests.get(trendQuery);
  if (known) return known;
  const request = fetch(`${API_BASE_URL}/api/markets/public/trend?${trendQuery}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { trend?: unknown } | null) => {
      const values = Array.isArray(data?.trend)
        ? (data.trend as unknown[]).filter((value): value is number => typeof value === "number" && Number.isFinite(value))
        : [];
      return values.length >= 2 ? values : null;
    })
    .catch(() => null);
  trendRequests.set(trendQuery, request);
  // A failed request may be tried again by the next card.
  void request.then((result) => { if (!result) trendRequests.delete(trendQuery); });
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

function initialsOf(text: string): string {
  const words = text.split(/[\s→/-]+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : text.slice(0, 3)).toUpperCase();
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
  const [fetchedTrend, setFetchedTrend] = useState<number[] | null>(null);
  useEffect(() => {
    setFetchedTrend(null);
    if (!model.trendQuery) return;
    let cancelled = false;
    void fetchTrend(model.trendQuery).then((result) => { if (!cancelled && result) setFetchedTrend(result); });
    return () => { cancelled = true; };
  }, [model.trendQuery]);
  const trend = fetchedTrend ?? undefined;
  // The 24h change comes from the same day of real data the chart draws.
  const change = trend ? trendChangePercent(trend) : undefined;
  const up = (change ?? 0) >= 0;
  return (
    <div className="data-panel" style={{ ["--panel-accent" as string]: model.accent }}>
      <div className="data-panel-head">
        <span className="data-panel-tag">{model.tag}</span>
        <span className="data-panel-source">{model.source}</span>
      </div>
      <div className="data-panel-identity">
        <span className={`data-panel-disc${icon ? " is-icon" : ""}${imageKind === "flag" ? " is-flag" : ""}${imageKind === "badge" ? " is-badge" : ""}`}>
          {icon ? icon : imageUrl && !imageFailed ? (
            <img src={imageUrl} alt={imageAlt ?? model.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
          ) : (
            <span className="data-panel-initials" aria-hidden="true">{fallbackText ?? initialsOf(model.title)}</span>
          )}
        </span>
        <span className="data-panel-names">
          <strong>{model.title}</strong>
          {model.subtitle && <span>{model.subtitle}</span>}
        </span>
        <span className="data-panel-value">
          <small>{model.headline.label}</small>
          <strong>{model.headline.value}</strong>
          {change !== undefined && (
            <span className={`data-panel-change ${up ? "is-up" : "is-down"}`}>
              {up ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% 24h
            </span>
          )}
        </span>
      </div>
      {trend && <Sparkline values={trend} color={up ? "#46e39a" : "#ff7a8e"} label={`${model.title}: last 24 hours`} />}
      {model.gauge && (
        <div className="data-panel-gauge" role="img" aria-label={`At listing ${model.gauge.nowText}, target ${model.gauge.targetText}`}>
          <div className="data-panel-track">
            <span
              className="data-panel-fill"
              style={{ left: `${Math.min(model.gauge.nowPos, model.gauge.targetPos)}%`, width: `${Math.abs(model.gauge.targetPos - model.gauge.nowPos)}%` }}
            />
            <span className="data-panel-now" style={{ left: `${model.gauge.nowPos}%` }} />
            <span className="data-panel-target" style={{ left: `${model.gauge.targetPos}%` }} />
          </div>
          <div className="data-panel-gauge-labels">
            <span>At listing <b>{model.gauge.nowText}</b></span>
            <span>Target <b>{model.gauge.targetText}</b></span>
          </div>
        </div>
      )}
    </div>
  );
}
