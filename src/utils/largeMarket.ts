/**
 * Deep audit D4: on a market whose pool is at least this size, a validator has to open the bot's source before voting,
 * and the market is left out of "Vote on all", so one wrong source value can't become a final result by one click.
 */
export const LARGE_MARKET_POOL_TOKENS = 500;

/** Pure: is a pool (in the token's smallest unit) at least the large-market size? */
export function isLargeMarket(totalStaked: bigint, decimals: number, limitTokens: number = LARGE_MARKET_POOL_TOKENS): boolean {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) return true; // unknown token: be careful
  return totalStaked >= BigInt(Math.round(limitTokens)) * 10n ** BigInt(decimals);
}
