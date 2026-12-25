import { NETWORK } from "./network";
import { productionChainById, type ProductionChainDeployment, type ProductionChainKey } from "./productionChainRegistry";
import { MAINNET_CHAIN_RELEASE } from "./chainRelease";

type NetworkFlags = { isTestnet: boolean; customChain: boolean };

/**
 * The mainnet chain the wallet is on when that chain isn't released yet; null otherwise (testnet, custom chain, no
 * wallet, a released chain, or a chain the site doesn't run on, which the wrong-network banner handles).
 */
export function unreleasedChainFor(
  walletChainId: number | null | undefined,
  network: NetworkFlags = NETWORK,
  release: Readonly<Record<ProductionChainKey, boolean>> = MAINNET_CHAIN_RELEASE,
): ProductionChainDeployment | null {
  if (network.isTestnet || network.customChain || walletChainId === null || walletChainId === undefined) return null;
  const chain = productionChainById(walletChainId);
  if (!chain) return null;
  return release[chain.key] ? null : chain;
}

/** True unless this is a mainnet chain that isn't released yet. */
export function isChainReleased(
  chainId: number,
  network: NetworkFlags = NETWORK,
  release: Readonly<Record<ProductionChainKey, boolean>> = MAINNET_CHAIN_RELEASE,
): boolean {
  return unreleasedChainFor(chainId, network, release) === null;
}

