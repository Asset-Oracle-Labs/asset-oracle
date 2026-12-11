/**
 * Owner's request (11 Dec 2026): the markets people engage with most come first, so they are easy to find and trade.
 *
 * Engagement uses real numbers only:
 * - people who joined and money in the pool (read from the chain for every market);
 * - stakes, stakes in the last 24 hours and comments (from the server's /api/markets/public/activity).
 * Recent stakes weigh most, so a new market with fresh action climbs quickly.
 *
 * Markets nobody has engaged with yet come after every engaged one, newest first, so a new market leads that group
 * instead of sinking to the bottom. Pure helpers, easy to test.
 */
export type MarketActivity = { stakes: number; stakes24h: number; lastStakeAt: string | null; comments: number };
export type ActivityMap = Readonly<Record<string, MarketActivity>>;

export type ActivityMarket = {
  id: string;
  onchainMarketId?: string | null;
  participantCount?: number | null;
  totalStaked?: string | null;
};

const NO_ACTIVITY: MarketActivity = { stakes: 0, stakes24h: 0, lastStakeAt: null, comments: 0 };

export function activityOf(market: ActivityMarket, activity: ActivityMap | undefined): MarketActivity {
  return (market.onchainMarketId && activity?.[market.onchainMarketId]) || NO_ACTIVITY;
}

/** Whole tokens in the pool (decimals: 18 on Asset Chain and BNB Smart Chain, 6 on Base). */
export function poolWhole(totalStaked: string | null | undefined, decimals: number): number {
  try {
    const raw = BigInt(totalStaked ?? "0");
    if (raw <= 0n) return 0;
    return Number(raw) / 10 ** decimals;
  } catch {
    return 0;
  }
}

/** The engagement score: people x3, stakes in the last day x4, all stakes x1, comments x2, plus a little for pool size. */
export function activityScore(market: ActivityMarket, activity: ActivityMap | undefined, decimals: number): number {
  const seen = activityOf(market, activity);
  const people = Math.max(0, market.participantCount ?? 0);
  return people * 3 + seen.stakes24h * 4 + seen.stakes + seen.comments * 2 + Math.log10(1 + poolWhole(market.totalStaked, decimals)) * 2;
}

/** Engaged: anyone has joined, staked or commented. */
export function isEngaged(market: ActivityMarket, activity: ActivityMap | undefined, decimals: number): boolean {
  return activityScore(market, activity, decimals) > 0;
}

function newerFirst(a: ActivityMarket, b: ActivityMarket): number {
  const idA = a.onchainMarketId && /^\d+$/.test(a.onchainMarketId) ? BigInt(a.onchainMarketId) : -1n;
  const idB = b.onchainMarketId && /^\d+$/.test(b.onchainMarketId) ? BigInt(b.onchainMarketId) : -1n;
  if (idA !== idB) return idB > idA ? 1 : -1;
  return b.id.localeCompare(a.id);
}

/**
 * Most active first. Engaged markets by score (ties: the most recent stake, then the newest market); then the markets
 * nobody has engaged with yet, newest first. `fallback` orders that second group instead, when given.
 */
export function sortByActivity<T extends ActivityMarket>(
  markets: readonly T[],
  activity: ActivityMap | undefined,
  decimals: number,
  fallback: (a: T, b: T) => number = newerFirst,
): T[] {
  const scored = markets.map((market) => ({ market, score: activityScore(market, activity, decimals) }));
  return scored.sort((a, b) => {
    const engagedA = a.score > 0;
    const engagedB = b.score > 0;
    if (engagedA !== engagedB) return engagedA ? -1 : 1;
    if (!engagedA) return fallback(a.market, b.market);
    if (a.score !== b.score) return b.score - a.score;
    const lastA = Date.parse(activityOf(a.market, activity).lastStakeAt ?? "") || 0;
    const lastB = Date.parse(activityOf(b.market, activity).lastStakeAt ?? "") || 0;
    if (lastA !== lastB) return lastB - lastA;
    return newerFirst(a.market, b.market);
  }).map((item) => item.market);
}

/** A range set's engagement: the sum over its levels. */
export function setActivityScore(markets: readonly ActivityMarket[], activity: ActivityMap | undefined, decimals: number): number {
  return markets.reduce((total, market) => total + activityScore(market, activity, decimals), 0);
}
