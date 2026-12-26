const BPS_DENOMINATOR = 10_000n;

/**
 * The trading fee each market contract charges on top of the stake: 1% on Markets V5 (testnet) and V6 (BNB Smart Chain
 * and Base), 2% on Markets V7 (Asset Chain mainnet since 26 Dec 2026). Every version has a public `tradingFeeBps`, so
 * the site reads it from the market's own contract; these are only the fallbacks while that read is on its way.
 */
export const TESTNET_TRADING_FEE_BPS = 100n;
export const MAINNET_TRADING_FEE_BPS = 200n;
/** The contracts never charge more than 10% (V7's own cap is 2%); anything else read back is ignored. */
const MAX_READ_TRADING_FEE_BPS = 1_000n;

/**
 * Pure: the trading fee to use. The contract's own value when it has answered; otherwise the network's highest live fee
 * (2% on mainnet), so an approval is never short and a balance check never lets through a stake the contract refuses.
 */
export function tradingFeeBpsOrFallback(read: bigint | undefined | null, isTestnet: boolean): bigint {
  if (typeof read === "bigint" && read > 0n && read <= MAX_READ_TRADING_FEE_BPS) return read;
  return isTestnet ? TESTNET_TRADING_FEE_BPS : MAINNET_TRADING_FEE_BPS;
}

/** Pure: "1%", "2%" or "1.5%", for the notes next to a stake. */
export function tradingFeeLabel(feeBps: bigint): string {
  const whole = feeBps / 100n;
  const rest = feeBps % 100n;
  return rest === 0n ? `${whole}%` : `${whole}.${rest.toString().padStart(2, "0").replace(/0$/, "")}%`;
}

/** The trading fee on a stake, rounded up exactly as the market contract charges it. */
export function tradingFeeOn(stakeAmount: bigint, feeBps: bigint = TESTNET_TRADING_FEE_BPS): bigint {
  return (stakeAmount * feeBps + BPS_DENOMINATOR - 1n) / BPS_DENOMINATOR;
}

/** Stake plus the market's trading fee (1% unless given), rounded up exactly as the market contract charges it. */
export function getStakeTotalWithFee(stakeAmount: bigint, feeBps: bigint = TESTNET_TRADING_FEE_BPS): bigint {
  return stakeAmount + tradingFeeOn(stakeAmount, feeBps);
}

/**
 * The settlement fee for a settled market. Markets V5, V6 and V7 charge it on the winners' profit only, that is on the
 * losing side's pool, so a winner always gets the stake back plus the rest of the profit.
 */
export function settlementFee(losingPool: bigint, settlementFeeBps: bigint): bigint {
  return (losingPool * settlementFeeBps) / 10_000n;
}

/** A winner's payout: their share of the whole pool after the fee, in proportion to their winning stake. */
export function winnerPayout(winningStake: bigint, winningPool: bigint, totalPool: bigint, settlementFeeBps: bigint): bigint {
  if (winningStake <= 0n || winningPool <= 0n) return 0n;
  const fee = settlementFee(totalPool - winningPool, settlementFeeBps);
  return (winningStake * (totalPool - fee)) / winningPool;
}

/** What a stake would pay if its side wins, assuming nobody else stakes after it. Mirrors the contract. */
export function estimatePayout(stake: bigint, sidePool: bigint, totalPool: bigint, settlementFeeBps: bigint): bigint {
  if (stake <= 0n) return 0n;
  return winnerPayout(stake, sidePool + stake, totalPool + stake, settlementFeeBps);
}

/** The largest stake whose total (stake + the trading fee, rounded up) fits in this balance. */
export function maxStakeForBalance(balance: bigint, feeBps: bigint = TESTNET_TRADING_FEE_BPS): bigint {
  if (balance <= 0n) return 0n;
  let stake = (balance * BPS_DENOMINATOR) / (BPS_DENOMINATOR + feeBps);
  while (stake > 0n && getStakeTotalWithFee(stake, feeBps) > balance) stake -= 1n;
  return stake;
}
