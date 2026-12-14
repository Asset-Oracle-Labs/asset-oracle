/**
 * One AssetClaw Genesis market of each kind at a time (owner, 14 Dec 2026, correcting 11 Dec: the one-at-a-time rule is
 * for the AssetClaw Genesis markets only). Every open SHALOM and WNT market shows. The Genesis markets are the weekly
 * mint market, the daily Asset Chain Pulse market and the daily whale trade market (and the older Genesis sales
 * markets until they close); of the open markets of one kind, only the one that closes soonest is listed, so the three
 * show side by side. Closed and settled markets are left as they are, and any market stays reachable from a bet, a link
 * or search history. Pure, easy to test.
 */
type Turnable = {
  id: string;
  closesAt?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null } | null;
};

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

/** Keeps every market except, for each Genesis kind, the open ones after the soonest-closing one. */
export function oneOpenAssetClaw<T extends Turnable>(markets: readonly T[], isOpen: (market: T) => boolean): T[] {
  const keep = new Map<string, T>();
  for (const market of markets) {
    if (!isAssetClawNftMarket(market) || !isOpen(market)) continue;
    const kind = metricOf(market);
    const current = keep.get(kind);
    const closes = Date.parse(market.closesAt ?? "");
    const keepCloses = current ? Date.parse(current.closesAt ?? "") : Number.NaN;
    if (!current || (Number.isFinite(closes) && (!Number.isFinite(keepCloses) || closes < keepCloses))) keep.set(kind, market);
  }
  return markets.filter((market) => !isAssetClawNftMarket(market) || !isOpen(market) || keep.get(metricOf(market)) === market);
}
