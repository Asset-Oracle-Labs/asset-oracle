const TRADING_FEE_BPS = 100n;
const BPS_DENOMINATOR = 10_000n;

/** Stake plus the 1% trading fee, rounded up exactly as the market contract charges it. */
export function getStakeTotalWithFee(stakeAmount: bigint): bigint {
  const tradingFee = (stakeAmount * TRADING_FEE_BPS + BPS_DENOMINATOR - 1n) / BPS_DENOMINATOR;
  return stakeAmount + tradingFee;
}

/**
 * What a stake would pay if its side wins, assuming nobody else stakes after it. Mirrors the
 * contract: winners share the whole pool minus the settlement fee, in proportion to their stake.
 * The mainnet contract caps the fee at the losing side's pool (capAtLosingPool), so a winner never
 * gets back less than the stake.
 */
export function estimatePayout(stake: bigint, sidePool: bigint, totalPool: bigint, settlementFeeBps: bigint, capAtLosingPool = false): bigint {
  if (stake <= 0n) return 0n;
  const newTotal = totalPool + stake;
  const newSide = sidePool + stake;
  let fee = (newTotal * settlementFeeBps) / 10_000n;
  const losingPool = newTotal - newSide;
  if (capAtLosingPool && fee > losingPool) fee = losingPool;
  return (stake * (newTotal - fee)) / newSide;
}

/** The largest stake whose total (stake + 1% fee, rounded up) fits in this balance. */
export function maxStakeForBalance(balance: bigint): bigint {
  if (balance <= 0n) return 0n;
  let stake = (balance * 10_000n) / 10_100n;
  while (stake > 0n && getStakeTotalWithFee(stake) > balance) stake -= 1n;
  return stake;
}
