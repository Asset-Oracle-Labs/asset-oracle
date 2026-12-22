/**
 * Home's top row (owner, 22 Dec 2026): Trending, Live, Disputed, Refunded and Settled. Home always opens on Trending:
 * every live market with at least one stake, however small. Pure, so it is easy to test.
 */
export type HomeRailTab = "trending" | "live" | "disputed" | "refunded" | "settled";

export const HOME_RAIL_TABS: ReadonlyArray<readonly [HomeRailTab, string]> = [
  ["trending", "Trending"], ["live", "Live"], ["disputed", "Disputed"], ["refunded", "Refunded"], ["settled", "Settled"],
];

export type RailMarket = {
  id: string;
  onchainLifecycleStatus?: string | null;
  participantCount?: number | null;
  totalStaked?: string | null;
};

/** At least one stake on the market: one person, or anything in the pool. */
export function hasStake(market: RailMarket): boolean {
  if ((market.participantCount ?? 0) > 0) return true;
  try { return BigInt(market.totalStaked || "0") > 0n; } catch { return false; }
}

/** The markets a tab shows, in the order given (Home passes them most active first). */
export function railMarkets<T extends RailMarket>(markets: readonly T[], tab: HomeRailTab, liveIds: Set<string>, settledIds: Set<string>): T[] {
  const status = (market: T) => (market.onchainLifecycleStatus ?? "").toUpperCase();
  switch (tab) {
    case "trending": return markets.filter((market) => liveIds.has(market.id) && hasStake(market));
    case "live": return markets.filter((market) => liveIds.has(market.id));
    case "disputed": return markets.filter((market) => !settledIds.has(market.id) && (status(market) === "DISPUTED" || status(market) === "ARBITRATION"));
    case "refunded": return markets.filter((market) => !settledIds.has(market.id) && status(market) === "REFUNDABLE");
    case "settled": return markets.filter((market) => settledIds.has(market.id));
  }
}
