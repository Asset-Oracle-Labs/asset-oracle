import { NETWORK } from "./network";
import { PRODUCTION_CHAINS } from "./productionChainRegistry";

/**
 * The chain the connected wallet is on, for code outside React (sign-in requests). useWalletStatus keeps it current.
 * Null while no wallet is connected or its chain is unknown.
 */
let walletChainId: number | null = null;

export function setWalletChainId(chainId: number | null): void {
  walletChainId = chainId;
}

export function getWalletChainId(): number | null {
  return walletChainId;
}

/**
 * The chain a sign-in names. Mainnet: the wallet's chain when it is Asset Chain, BNB Smart Chain or Base, so the
 * signed message names the network the person is using. Testnet, custom chains and any other case: this build's chain.
 */
export function signInChainIdFor(
  walletChain: number | null,
  network: { isTestnet: boolean; customChain: boolean; chainId: number } = NETWORK,
  productionChainIds: readonly number[] = PRODUCTION_CHAINS.map((chain) => chain.chainId),
): number {
  if (network.isTestnet || network.customChain || walletChain === null) return network.chainId;
  return productionChainIds.includes(walletChain) ? walletChain : network.chainId;
}
