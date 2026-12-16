/**
 * One AssetClaw Genesis market of each kind at a time (owner, 14 Dec 2026, correcting 11 Dec: the one-at-a-time rule is
 * for the AssetClaw Genesis markets only). Every open SHALOM and WNT market shows. The Genesis markets are the weekly
 * mint market, the daily Asset Chain Pulse market and the daily whale trade market (and the older Genesis sales
 * markets until they close); of the open markets of one kind, only the one that closes soonest is listed, so the three
 * show side by side. Closed and settled markets are left as they are, and any market stays reachable from a bet, a link
 * or search history. Pure, easy to test.
 *
 * Owner, 16 Dec 2026: a daily market now opens again up to three hours before the last one of its type closes. For that
 * time the one about to close is not listed, so each SHALOM, WNT and Genesis card shows once, the newer one.
 */
type Turnable = {
  id: string;
  closesAt?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null; query?: unknown } | null;
};

/** How long before it closes a market gives way to the newer market of its type. */
export const HANDOVER_MS = 3 * 60 * 60_000;

/** The metrics of the three Genesis markets that share the blue Genesis card. */
export const GENESIS_METRICS = ["nft_mints_7d", "chain_pulse", "whale_trades_24h"] as const;

export function isAssetClawMarket(market: Turnable): boolean {
  return String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase() === "assetclaw";
}

const metricOf = (market: Turnable) => String(market.resolutionRule?.metric ?? "").trim().toLowerCase();

/** An AssetClaw Genesis market: the NFT markets (nft_…), the chain Pulse market and the whale trade market. */
export function isAssetClawNftMarket(market: Turnable): boolean {
  if (!isAssetClawMarket(market)) return false;
  const metric = metricOf(market);
  return metric.startsWith("nft_") || (GENESIS_METRICS as readonly string[]).includes(metric);
}

/** The type of an AssetClaw market: its metric, and for a token market the token it is about. */
function typeOf(market: Turnable): string {
  const query = market.resolutionRule?.query;
  const token = query && typeof query === "object" ? (query as Record<string, unknown>).tokenAddress ?? (query as Record<string, unknown>).tokenSymbol : "";
  return isAssetClawNftMarket(market) ? metricOf(market) : `${metricOf(market)}:${String(token ?? "").toLowerCase()}`;
}

/**
 * Keeps every market except, for each Genesis kind, the open ones after the soonest-closing one, and any open AssetClaw
 * market that closes within three hours while a newer open market of the same type is listed.
 */
export function oneOpenAssetClaw<T extends Turnable>(markets: readonly T[], isOpen: (market: T) => boolean, nowMs: number = Date.now()): T[] {
  const open = markets.filter((market) => isAssetClawMarket(market) && isOpen(market));
  const closesOf = (market: T) => Date.parse(market.closesAt ?? "");
  // A market about to close gives way when another open market of its type closes later.
  const handedOver = new Set<T>(open.filter((market) => {
    const closes = closesOf(market);
    return Number.isFinite(closes) && closes - nowMs <= HANDOVER_MS
      && open.some((other) => other !== market && typeOf(other) === typeOf(market) && closesOf(other) > closes);
  }));
  const keep = new Map<string, T>();
  for (const market of open) {
    if (!isAssetClawNftMarket(market) || handedOver.has(market)) continue;
    const kind = metricOf(market);
    const current = keep.get(kind);
    const closes = closesOf(market);
    const keepCloses = current ? closesOf(current) : Number.NaN;
    if (!current || (Number.isFinite(closes) && (!Number.isFinite(keepCloses) || closes < keepCloses))) keep.set(kind, market);
  }
  return markets.filter((market) => {
    if (!isAssetClawMarket(market) || !isOpen(market)) return true;
    if (handedOver.has(market)) return false;
    return !isAssetClawNftMarket(market) || keep.get(metricOf(market)) === market;
  });
}
