/**
 * Home's top row (owner, 22 Dec 2026; tester feedback, 29 Dec 2026): Trending, Live and Ended, where Ended holds the
 * settled, refunded and disputed markets that had a tab each before. Home always opens on Trending: every live market
 * with at least one stake, however small. Pure, so it is easy to test.
 */
export type HomeRailTab = "trending" | "live" | "ended";

export const HOME_RAIL_TABS: ReadonlyArray<readonly [HomeRailTab, string]> = [
  ["trending", "Trending"], ["live", "Live"], ["ended", "Ended"],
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
    // Settled, refunded or disputed: each card still shows which.
    case "ended": return markets.filter((market) => settledIds.has(market.id)
      || ["DISPUTED", "ARBITRATION", "REFUNDABLE"].includes(status(market)));
  }
}
