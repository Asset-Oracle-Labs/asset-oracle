import { NETWORK } from "./network";
import { PRODUCTION_CHAINS } from "./productionChainRegistry";
import { isChainReleased } from "./chainGate";

/** Chains shown as supported by the production application. */
export type SupportedChain = {
  name: string;
  logo: string;
  mark: string;
  chainId: number;
  explorerUrl: string;
};

/** Asset Chain mainnet, the home network. */
export const ASSET_CHAIN_ID = 42420;
/**
 * Asset Chain's round logo with the mark filling the circle, for the small round spots where the home network should
 * stand out: the network button beside the bell and the chain picker (owner, 26 Dec 2026: the usual logo's small mark
 * in a large white circle looked too tiny there).
 */
export const ASSET_CHAIN_BADGE = "/logos/assetchain-badge.webp";

const ASSET_CHAIN: SupportedChain = {
  name: "Asset Chain",
  logo: "/logos/assetchain.webp",
  mark: "/partners/assetchain-mark.webp",
  chainId: 42420,
  explorerUrl: "https://scan.assetchain.org",
};

/** True for Asset Chain, mainnet or testnet (both use its logo). */
export function isAssetChain(chain: SupportedChain): boolean {
  return chain.logo === ASSET_CHAIN.logo;
}

export const MAINNET_CHAIN_PRESENTATION: Readonly<Record<number, SupportedChain>> = {
  42420: ASSET_CHAIN,
  56: {
    name: "BNB Smart Chain",
    logo: "/logos/bnbchain.webp",
    mark: "/partners/bnbchain-mark.webp",
    chainId: 56,
    explorerUrl: "https://bscscan.com",
  },
  8453: {
    name: "Base",
    logo: "/partners/base-square-blue.svg",
    mark: "/partners/base-square-blue.svg",
    chainId: 8453,
    explorerUrl: "https://basescan.org",
  },
};

const PRIMARY_CHAIN: SupportedChain = NETWORK.customChain
  ? {
      name: NETWORK.brandName,
      logo: NETWORK.brandLogo,
      mark: NETWORK.brandLogo,
      chainId: NETWORK.chainId,
      explorerUrl: NETWORK.explorerUrl,
    }
  : NETWORK.isTestnet
    ? { ...ASSET_CHAIN, name: "Asset Chain Testnet", chainId: NETWORK.chainId, explorerUrl: NETWORK.explorerUrl }
    : (MAINNET_CHAIN_PRESENTATION[PRODUCTION_CHAINS.find((chain) => chain.chainId === NETWORK.chainId)?.chainId ?? -1] ?? ASSET_CHAIN);

/** Testnet/custom builds remain isolated; production lists only registered deployed networks. */
export function supportedChainsFor(primary: SupportedChain, isTestnet: boolean): SupportedChain[] {
  if (isTestnet || NETWORK.customChain) return [primary];
  return PRODUCTION_CHAINS
    .map((chain) => MAINNET_CHAIN_PRESENTATION[chain.chainId])
    .filter((chain): chain is SupportedChain => Boolean(chain));
}

export const SUPPORTED_CHAINS: readonly SupportedChain[] = supportedChainsFor(PRIMARY_CHAIN, NETWORK.isTestnet);

/**
 * The chains people are invited to use: on mainnet, only the released ones (Asset Chain until the owner releases BNB
 * Smart Chain and Base in chainRelease.ts). Testnet and custom builds: their one chain.
 */
export const RELEASED_CHAINS: readonly SupportedChain[] = SUPPORTED_CHAINS.filter((chain) => isChainReleased(chain.chainId));
