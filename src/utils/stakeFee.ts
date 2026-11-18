const TRADING_FEE_BPS = 100n;
const BPS_DENOMINATOR = 10_000n;

/** Stake plus the 1% trading fee, rounded up exactly as the market contract charges it. */
export function getStakeTotalWithFee(stakeAmount: bigint): bigint {
  const tradingFee = (stakeAmount * TRADING_FEE_BPS + BPS_DENOMINATOR - 1n) / BPS_DENOMINATOR;
  return stakeAmount + tradingFee;
}
