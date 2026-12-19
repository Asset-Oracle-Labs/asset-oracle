/**
 * Full security audit (12 Dec 2026), N6: on Base, markets settle in bridged USDT (6 decimals; BaseScan calls it
 * Bridged Tether USD). Tether doesn't issue or redeem it there, so its value depends on the bridge that made it. The
 * site says so wherever people stake or hold it on Base, and keeps Base stakes small until volume grows. The agent
 * connector keeps the same caps.
 */

/** Chains whose stake token is a bridged copy rather than one the issuer mints there. */
export const BRIDGED_USDT_CHAIN_IDS: readonly number[] = [8453];

/** Base stake caps, in whole tokens: one wallet on one market, and one market's two sides together. */
export const BASE_STAKE_CAPS = { maxStakePerWallet: 50, maxPool: 500 } as const;

export function isBridgedUsdtChain(chainId: number): boolean {
  return BRIDGED_USDT_CHAIN_IDS.includes(chainId);
}

/** The stake caps a chain adds, or null when it adds none. */
export function chainStakeCaps(chainId: number): { maxStakePerWallet: number; maxPool: number } | null {
  return isBridgedUsdtChain(chainId) ? BASE_STAKE_CAPS : null;
}

/** The token's full name on a chain, for the balance card. */
export function stablecoinName(symbol: string, chainId: number): string {
  if (symbol === "USDT") return isBridgedUsdtChain(chainId) ? "Bridged Tether USD" : "USDT stablecoin";
  if (symbol === "USDC") return "Bridged USD Coin";
  return symbol;
}

/** The note under the stake box on a bridged-USDT chain. */
export function bridgedUsdtNote(symbol: string): string {
  return `On Base, stakes are paid in bridged ${symbol} (BaseScan calls it Bridged Tether USD). Tether doesn't issue or redeem it on Base, so its value depends on the bridge. To keep that risk small, this site lets each wallet stake up to ${BASE_STAKE_CAPS.maxStakePerWallet} ${symbol} on a Base market, and the whole market up to ${BASE_STAKE_CAPS.maxPool} ${symbol}, for now. The contract doesn't enforce this yet.`;
}

/** Plain words for a stake over the Base caps. */
export function chainCapMessage(room: number, symbol: string): string {
  if (room <= 0) return `This Base market is full on this site for now: each wallet can stake up to ${BASE_STAKE_CAPS.maxStakePerWallet} ${symbol} and the whole market up to ${BASE_STAKE_CAPS.maxPool} ${symbol}, because Base uses bridged ${symbol}.`;
  return `You can stake up to ${Number(room.toFixed(2))} ${symbol} more on this Base market for now, because Base uses bridged ${symbol}.`;
}
