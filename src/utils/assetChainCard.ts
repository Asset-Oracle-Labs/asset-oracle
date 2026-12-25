/**
 * The blue Asset Chain card (owner, 25 Dec 2026: "Blue toned card for it, and their logo be displayed"): one card style
 * for the markets about the Asset Chain blockchain itself, one UTC day each: its transactions, its DEX volume and its
 * total value locked. The line is worked out by the server from the 7 days before the market's day; the card only
 * shows it. Pure, easy to test.
 */
export type AssetChainKind = "transactions" | "dex" | "tvl";

type Rule = { sourceId?: unknown; metric?: unknown; targetValue?: unknown; query?: Record<string, unknown> | null } | null | undefined;

/** The server's source for these markets (backend assetChainNetwork.ts). */
export const ASSET_CHAIN_NETWORK_SOURCE = "assetchain-network";
/** The Asset Chain mark (transparent), shown in white as the banner's watermark. */
export const ASSET_CHAIN_MARK = "/partners/assetchain-mark.webp";

const KINDS: Record<string, AssetChainKind> = { transactions: "transactions", dex_volume_usd: "dex", tvl_usd: "tvl" };

export function assetChainKindOf(rule: Rule): AssetChainKind | null {
  if (String(rule?.sourceId ?? "").trim().toLowerCase() !== ASSET_CHAIN_NETWORK_SOURCE) return null;
  return KINDS[String(rule?.metric ?? "").trim().toLowerCase()] ?? null;
}

export type AssetChainCardModel = {
  kind: AssetChainKind;
  /** The kicker over the banner, e.g. "TRANSACTIONS · DAILY". */
  kicker: string;
  /** The UTC day the market counts, e.g. "Sat 27 Dec", or null on a market without one. */
  day: string | null;
  /** What the line is, e.g. "Line · 7-day average". */
  lineLabel: string;
  /** The line as written, e.g. "4,050" or "$79,800", or null when the market has none. */
  line: string | null;
  /** Where the figure comes from, for the card's foot. */
  source: string;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Pure: a UTC day as "Sat 27 Dec". */
export function shortDay(day: string): string | null {
  if (!DAY.test(day)) return null;
  const date = new Date(`${day}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) return null;
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const month = date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  return `${weekday} ${date.getUTCDate()} ${month}`;
}

const whole = (value: number) => Math.round(value).toLocaleString("en-US");

/** Pure: what the card shows. */
export function assetChainCardModel(rule: Rule): AssetChainCardModel | null {
  const kind = assetChainKindOf(rule);
  if (!kind) return null;
  const target = typeof rule?.targetValue === "number" && Number.isFinite(rule.targetValue) && rule.targetValue >= 0 ? rule.targetValue : null;
  const day = shortDay(String(rule?.query?.startDate ?? ""));
  if (kind === "transactions") {
    return { kind, kicker: "TRANSACTIONS · DAILY", day, lineLabel: "Line · 7-day average", line: target === null ? null : whole(target), source: "Asset Chain explorer" };
  }
  if (kind === "dex") {
    return { kind, kicker: "DEX VOLUME · DAILY", day, lineLabel: "Line · usual day of the last 7", line: target === null ? null : `$${whole(target)}`, source: "DefiLlama" };
  }
  return { kind, kicker: "VALUE LOCKED · DAILY", day, lineLabel: "Line · 7-day average", line: target === null ? null : `$${whole(target)}`, source: "DefiLlama" };
}
