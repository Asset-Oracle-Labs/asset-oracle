import { NETWORK } from "../config/network";

/** Below this much RWA (or the chain's coin) a transaction may fail for gas. */
export const MIN_GAS_WEI = 2_000_000_000_000_000n; // 0.002

const trim = (value: string) => (value.includes(".") ? value.replace(/\.?0+$/, "") : value);

/**
 * "Insufficient funds" in plain words (owner's rule, 7 Dec 2026): what the wallet has, what is needed, and how to get
 * more. On testnet with Asset Oracle Test USDC it points to the free claim.
 */
export function insufficientFundsMessage(input: { need: string; have: string; symbol?: string }): string {
  const symbol = input.symbol ?? (NETWORK.feeToken.claimable ? "tUSDC" : NETWORK.feeToken.symbol);
  const head = `Insufficient funds: you have ${trim(input.have)} ${symbol}, this needs ${trim(input.need)} ${symbol}.`;
  if (NETWORK.isTestnet && NETWORK.feeToken.claimable) return `${head} Tap “Get 100 test USDC” to claim free test USDC (once every 24 hours).`;
  if (NETWORK.isTestnet) return `${head} Get test USDC from the testnet guide.`;
  return `${head} Add ${symbol} to this wallet and try again.`;
}

/** Not enough of the chain's coin to pay the network fee. */
export function insufficientGasMessage(): string {
  return NETWORK.isTestnet
    ? `Insufficient funds for gas: this wallet needs a little ${NETWORK.nativeSymbol}. Get it free at faucet.assetchain.org.`
    : `Insufficient funds for gas: add a little ${NETWORK.nativeSymbol} to this wallet to pay the network fee.`;
}
