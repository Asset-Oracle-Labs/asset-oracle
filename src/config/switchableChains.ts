import type { Chain } from "viem";
import { NETWORK } from "./network";
import { assetChain } from "./assetChain";
import { bnbSmartChain, baseMainnet } from "./mainnetChains";

/**
 * The networks a connected wallet may sit on while using this build.
 * Mainnet runs the whole site on whichever of Asset Chain, BNB Smart Chain or Base the wallet picks;
 * the Enugu testnet and VITE_CUSTOM_CHAIN_* builds stay on their one chain.
 */
export function switchableChainsFor<T extends { id: number }>(primary: T, mainnetExtras: readonly T[], multiChain: boolean): readonly T[] {
  if (!multiChain) return [primary];
  return [primary, ...mainnetExtras.filter((chain) => chain.id !== primary.id)];
}

/** True on the mainnet build, where the wallet can move between Asset Chain, BNB Smart Chain and Base. */
export const MULTI_CHAIN = !NETWORK.isTestnet && !NETWORK.customChain;

export const SWITCHABLE_CHAINS: readonly Chain[] = switchableChainsFor<Chain>(assetChain, [bnbSmartChain, baseMainnet], MULTI_CHAIN);

export function switchableChainById(chainId: number | null | undefined): Chain | undefined {
  if (chainId === null || chainId === undefined) return undefined;
  return SWITCHABLE_CHAINS.find((chain) => chain.id === chainId);
}

/** Short names for the chain picker. */
export function shortChainName(chainId: number): string {
  if (chainId === 56) return "BNB";
  if (chainId === 8453) return "Base";
  if (chainId === 42420) return "Asset Chain";
  return switchableChainById(chainId)?.name ?? `Chain ${chainId}`;
}
