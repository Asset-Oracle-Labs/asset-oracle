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

const ASSET_CHAIN: SupportedChain = {
  name: "Asset Chain",
  logo: "/logos/assetchain-large-mark.webp",
  mark: "/partners/assetchain-mark.webp",
  chainId: 42420,
  explorerUrl: "https://scan.assetchain.org",
};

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
