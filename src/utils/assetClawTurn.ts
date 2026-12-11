/**
 * One AssetClaw market at a time (owner, 11 Dec 2026). The bot now opens the next AssetClaw market only when the
 * current one closes; markets opened before that change (and the doubles left from the 5 Dec contract redeploys)
 * can still overlap. The Browse list therefore shows only the open AssetClaw market that closes soonest; the others
 * come back into view one by one as each closes. Closed and settled AssetClaw markets are left as they are, and any
 * market stays reachable from a bet, a link or search history. Pure, easy to test.
 */
type Turnable = {
  id: string;
  closesAt?: string | null;
  resolutionRule?: { sourceId?: string | null } | null;
};

export function isAssetClawMarket(market: Turnable): boolean {
  return String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase() === "assetclaw";
}

/** Keeps every market except the open AssetClaw ones after the first: only the soonest-closing open one stays. */
export function oneOpenAssetClaw<T extends Turnable>(markets: readonly T[], isOpen: (market: T) => boolean): T[] {
  let keep: T | null = null;
  for (const market of markets) {
    if (!isAssetClawMarket(market) || !isOpen(market)) continue;
    const closes = Date.parse(market.closesAt ?? "");
    const keepCloses = keep ? Date.parse(keep.closesAt ?? "") : Number.NaN;
    if (!keep || (Number.isFinite(closes) && (!Number.isFinite(keepCloses) || closes < keepCloses))) keep = market;
  }
  return markets.filter((market) => !isAssetClawMarket(market) || !isOpen(market) || market === keep);
}
