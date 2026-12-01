const TRADING_FEE_BPS = 100n;
const BPS_DENOMINATOR = 10_000n;

/** Stake plus the 1% trading fee, rounded up exactly as the market contract charges it. */
export function getStakeTotalWithFee(stakeAmount: bigint): bigint {
  const tradingFee = (stakeAmount * TRADING_FEE_BPS + BPS_DENOMINATOR - 1n) / BPS_DENOMINATOR;
  return stakeAmount + tradingFee;
}

/**
 * The settlement fee for a settled market. Markets V5 (feeOnProfit) charges it on the winners' profit only, that is on
 * the losing side's pool, so a winner always gets the stake back plus the rest of the profit. The live testnet's V3
 * charges it on the whole pool.
 */
export function settlementFee(totalPool: bigint, losingPool: bigint, settlementFeeBps: bigint, feeOnProfit: boolean): bigint {
  return ((feeOnProfit ? losingPool : totalPool) * settlementFeeBps) / 10_000n;
}

/** A winner's payout: their share of the whole pool after the fee, in proportion to their winning stake. */
export function winnerPayout(winningStake: bigint, winningPool: bigint, totalPool: bigint, settlementFeeBps: bigint, feeOnProfit: boolean): bigint {
  if (winningStake <= 0n || winningPool <= 0n) return 0n;
  const fee = settlementFee(totalPool, totalPool - winningPool, settlementFeeBps, feeOnProfit);
  return (winningStake * (totalPool - fee)) / winningPool;
}

/** What a stake would pay if its side wins, assuming nobody else stakes after it. Mirrors the contract. */
export function estimatePayout(stake: bigint, sidePool: bigint, totalPool: bigint, settlementFeeBps: bigint, feeOnProfit = false): bigint {
  if (stake <= 0n) return 0n;
  return winnerPayout(stake, sidePool + stake, totalPool + stake, settlementFeeBps, feeOnProfit);
}

/** The largest stake whose total (stake + 1% fee, rounded up) fits in this balance. */
export function maxStakeForBalance(balance: bigint): bigint {
  if (balance <= 0n) return 0n;
  let stake = (balance * 10_000n) / 10_100n;
  while (stake > 0n && getStakeTotalWithFee(stake) > balance) stake -= 1n;
  return stake;
}
