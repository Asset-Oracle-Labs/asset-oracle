/**
 * Range market cards (owner's redesign, 11 Dec 2026): each weekly range set shows as one card with the asset's own
 * logo and name, never its category ("Digital assets", "Economics"). The card is a price ladder: every level is its
 * own YES/NO market, highest first, with a line where the price stood when the set opened.
 * Pure helpers, easy to test.
 */
import { outcomeKeyOf, type OutcomeMarket } from "./outcomeGroups";
import { formatNumber, formatDateParts } from "./intlCache";

export type RangeMarket = OutcomeMarket & { resolvesAt?: string | null; totalStaked?: string | null };

/** The weekly range sets the backend makes (config/market-generation-templates.mainnet-extra.json). */
export type RangeAsset = { key: string; name: string; ticker: string; accent: string };

const ASSETS: Record<string, Omit<RangeAsset, "key">> = {
  BTC: { name: "Bitcoin", ticker: "BTC", accent: "#F7931A" },
  ETH: { name: "Ethereum", ticker: "ETH", accent: "#627EEA" },
  SOL: { name: "Solana", ticker: "SOL", accent: "#14C38E" },
  BNB: { name: "BNB", ticker: "BNB", accent: "#F3BA2F" },
  XRP: { name: "XRP", ticker: "XRP", accent: "#8FA3B3" },
  RWA: { name: "Xend Finance", ticker: "RWA", accent: "#2E8BFF" },
  GOLD: { name: "Gold (PAX Gold)", ticker: "PAXG", accent: "#E3B341" },
  "USD-NGN": { name: "Dollar to naira", ticker: "USD/NGN", accent: "#1F9D57" },
  "USD-GHS": { name: "Dollar to cedi", ticker: "USD/GHS", accent: "#E9B100" },
  "USD-KES": { name: "Dollar to shilling", ticker: "USD/KES", accent: "#C0392B" },
  "USD-ZAR": { name: "Dollar to rand", ticker: "USD/ZAR", accent: "#16856F" },
};

/** Order of the asset filter: coins first, then currencies. */
export const RANGE_ASSET_ORDER = Object.keys(ASSETS);

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** "range:BTC" or "range:BTC:2026-12-14" -> "BTC"; "" when the market is not part of a range set. */
export function rangeAssetKey(market: OutcomeMarket): string {
  const parts = text(market.resolutionRule?.query?.groupKey).split(":");
  return parts[0]?.toLowerCase() === "range" && parts[1] ? parts[1].toUpperCase() : "";
}

/** The asset's name, ticker and colour; an unknown set falls back to its title and a neutral colour. */
export function rangeAssetOf(market: OutcomeMarket, fallbackName = ""): RangeAsset {
  const key = rangeAssetKey(market);
  const known = ASSETS[key];
  if (known) return { key, ...known };
  const query = market.resolutionRule?.query ?? {};
  const base = text(query.base).toUpperCase();
  const quote = text(query.quote).toUpperCase();
  const ticker = base && quote ? `${base}/${quote}` : key || "RANGE";
  return { key: key || ticker, name: fallbackName || ticker, ticker, accent: "#12D9F5" };
}

const SYMBOLS: Record<string, string> = { USD: "$", NGN: "₦", GHS: "₵", KES: "KSh ", ZAR: "R " };

/** A level or price in its own money: "$92,400", "$0.0412", "₦1,452", "₵11.05", "KSh 129.4". */
export function formatRangeValue(value: number, currency?: string | null): string {
  if (!Number.isFinite(value)) return "–";
  const code = text(currency).toUpperCase();
  const abs = Math.abs(value);
  const number = abs >= 1000
    ? formatNumber(value, "en-US", { maximumFractionDigits: 0 })
    : abs >= 1
      ? formatNumber(value, "en-US", { maximumFractionDigits: 2 })
      : formatNumber(value, "en-US", { maximumSignificantDigits: 3 });
  const symbol = SYMBOLS[code];
  if (symbol) return `${symbol}${number}`;
  return code ? `${number} ${code}` : number;
}

/** "Where will Bitcoin be in one week?" -> "Where will Bitcoin be on Thu 17 Dec?" (the day the set is decided). */
export function rangeQuestion(title: string, decidedAt: string | null | undefined, timeZone?: string): string {
  const at = Date.parse(decidedAt ?? "");
  if (!Number.isFinite(at) || !/\s+in one week\?$/i.test(title)) return title;
  const day = formatDateParts(new Date(at), "en-GB", { weekday: "short", day: "numeric", month: "short", ...(timeZone ? { timeZone } : {}) });
  return title.replace(/\s+in one week\?$/i, ` on ${day.replace(",", "")}?`);
}

export type RangeSet<T extends RangeMarket> = {
  key: string;
  asset: RangeAsset;
  title: string;
  closesAt: string;
  resolvesAt: string | null;
  /** Highest level first, as a price ladder reads. */
  markets: T[];
};

/** Pure: range markets grouped into one set per asset and week. A set with a single level is still a set. */
export function buildRangeSets<T extends RangeMarket>(markets: readonly T[]): RangeSet<T>[] {
  const byKey = new Map<string, T[]>();
  for (const market of markets) {
    const key = outcomeKeyOf(market) ?? `single|${market.id}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key)!.push(market);
  }
  return [...byKey].map(([key, list]) => {
    const sorted = [...list].sort((a, b) => (b.resolutionRule?.targetValue ?? 0) - (a.resolutionRule?.targetValue ?? 0));
    const first = sorted[0]!;
    const title = text(first.resolutionRule?.query?.groupTitle) || first.question;
    const times = (pick: (market: T) => string | null | undefined) =>
      sorted.map((market) => Date.parse(pick(market) ?? "")).filter(Number.isFinite);
    const close = times((market) => market.closesAt);
    const resolve = times((market) => market.resolvesAt);
    return {
      key,
      asset: rangeAssetOf(first, title),
      title,
      closesAt: close.length ? new Date(Math.min(...close)).toISOString() : first.closesAt,
      resolvesAt: resolve.length ? new Date(Math.max(...resolve)).toISOString() : null,
      markets: sorted,
    };
  });
}

/** The price when the set opened: the middle of the levels' saved snapshots (they are taken together). */
export function openValueOf(markets: readonly OutcomeMarket[]): number | null {
  const values = markets
    .map((market) => (market.resolutionRule?.query?.snapshot as { value?: unknown } | undefined)?.value)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .sort((a, b) => a - b);
  if (!values.length) return null;
  return values[Math.floor(values.length / 2)]!;
}

export type LadderResult = "YES" | "NO" | "VOID" | null;
export type LadderLevel<T> = { kind: "level"; market: T; label: string; percent: number | null; result: LadderResult };
export type LadderLine = { kind: "line"; text: string };
export type LadderRow<T> = LadderLevel<T> | LadderLine;

const RESULT: Record<number, LadderResult> = { 1: "YES", 2: "NO", 3: "VOID" };

/**
 * The card's rows, highest level first. Open: a line "Open $92,400" sits below the levels the price had not reached
 * yet. Settled: a line "Ended here" sits between the levels that came out NO and those that came out YES.
 */
export function ladderRows<T extends OutcomeMarket>(
  markets: readonly T[],
  options: { openValue: number | null; outcomes?: ReadonlyMap<string, number>; settled: boolean },
): LadderRow<T>[] {
  const levels = markets.map((market): LadderLevel<T> => {
    const value = market.resolutionRule?.targetValue;
    const label = typeof value === "number" ? `Above ${formatRangeValue(value, market.resolutionRule?.currency)}` : market.question;
    return {
      kind: "level",
      market,
      label,
      percent: typeof market.oddsYes === "number" && Number.isFinite(market.oddsYes) ? Math.round(market.oddsYes) : null,
      result: options.settled ? RESULT[options.outcomes?.get(market.id) ?? 0] ?? null : null,
    };
  });
  if (options.settled) {
    const firstYes = levels.findIndex((row) => row.result === "YES");
    // Only a clean split (NOs above, YESes below, both present) says where the price ended.
    const clean = firstYes > 0 && levels.every((row, index) => row.result === (index < firstYes ? "NO" : "YES"));
    if (clean) return [...levels.slice(0, firstYes), { kind: "line", text: "Ended here" } as LadderLine, ...levels.slice(firstYes)];
    return levels;
  }
  if (options.openValue === null || levels.length === 0) return levels;
  const currency = markets[0]?.resolutionRule?.currency;
  const index = levels.findIndex((row) => (row.market.resolutionRule?.targetValue ?? Infinity) < options.openValue!);
  const line: LadderLine = { kind: "line", text: `Open ${formatRangeValue(options.openValue, currency)}` };
  const at = index === -1 ? levels.length : index;
  return [...levels.slice(0, at), line, ...levels.slice(at)];
}

/** Settled: "$610 – $640" (between the highest YES and the lowest NO), "Above $660" or "Below $560"; null if unclear. */
export function endedBetween<T extends OutcomeMarket>(rows: readonly LadderRow<T>[]): string | null {
  const levels = rows.filter((row): row is LadderLevel<T> => row.kind === "level");
  if (!levels.length || levels.some((row) => row.result !== "YES" && row.result !== "NO")) return null;
  const value = (row: (typeof levels)[number]) => formatRangeValue(row.market.resolutionRule?.targetValue ?? NaN, row.market.resolutionRule?.currency);
  const firstYes = levels.findIndex((row) => row.result === "YES");
  if (firstYes === 0) return `Above ${value(levels[0]!)}`;
  if (firstYes === -1) return `Below ${value(levels[levels.length - 1]!)}`;
  if (levels.slice(firstYes).some((row) => row.result !== "YES")) return null;
  return `${value(levels[firstYes]!)} – ${value(levels[firstYes - 1]!)}`;
}

/** Everything staked across the set's levels, in the fee token's smallest unit. */
export function setPool(markets: readonly RangeMarket[]): bigint {
  let total = 0n;
  for (const market of markets) {
    try { total += BigInt(market.totalStaked ?? "0"); } catch { /* not a number: left out */ }
  }
  return total;
}

/** "5d 18h left", "3h 20m left", "12m left"; null once closed. */
export function shortTimeLeft(targetMs: number, nowMs: number): string | null {
  const left = targetMs - nowMs;
  if (!Number.isFinite(left) || left <= 0) return null;
  const minutes = Math.max(1, Math.floor(left / 60_000));
  const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}
