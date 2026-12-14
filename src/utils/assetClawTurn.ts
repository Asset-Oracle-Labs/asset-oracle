/**
 * One AssetClaw NFT market at a time (owner, 14 Dec 2026, correcting 11 Dec: the one-at-a-time rule is for the
 * AssetClaw Genesis NFT markets only). Every open SHALOM and WNT market shows; of the open NFT sales markets, only the
 * one that closes soonest is listed, so people see one NFT market a day (the 24-hour one). The others come back into
 * view as each closes. Closed and settled markets are left as they are, and any market stays reachable from a bet, a
 * link or search history. Pure, easy to test.
 */
type Turnable = {
  id: string;
  closesAt?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null } | null;
};

export function isAssetClawMarket(market: Turnable): boolean {
  return String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase() === "assetclaw";
}

/** An AssetClaw NFT sales market (metric nft_sales_24h or nft_sales_7d). */
export function isAssetClawNftMarket(market: Turnable): boolean {
  return isAssetClawMarket(market) && String(market.resolutionRule?.metric ?? "").trim().toLowerCase().startsWith("nft_");
}

/** Keeps every market except the open AssetClaw NFT ones after the first: only the soonest-closing open one stays. */
export function oneOpenAssetClaw<T extends Turnable>(markets: readonly T[], isOpen: (market: T) => boolean): T[] {
  let keep: T | null = null;
  for (const market of markets) {
    if (!isAssetClawNftMarket(market) || !isOpen(market)) continue;
    const closes = Date.parse(market.closesAt ?? "");
    const keepCloses = keep ? Date.parse(keep.closesAt ?? "") : Number.NaN;
    if (!keep || (Number.isFinite(closes) && (!Number.isFinite(keepCloses) || closes < keepCloses))) keep = market;
  }
  return markets.filter((market) => !isAssetClawNftMarket(market) || !isOpen(market) || market === keep);
}
