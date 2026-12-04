import { NETWORK } from "./network";

/**
 * The chains Asset Oracle is live on, shown in the footer ("Supported chains"). One entry per chain: when Asset
 * Oracle goes multi-chain, adding a chain here adds it to the footer (and, later, the network switcher and the
 * Developers page). List only chains where the contracts are actually live.
 */
export type SupportedChain = {
  name: string;
  /** Round logo in public/logos (market cards). */
  logo: string;
  /** The bare mark, transparent, for the footer strip. */
  mark: string;
  chainId: number;
  explorerUrl: string;
};

export const SUPPORTED_CHAINS: readonly SupportedChain[] = [
  NETWORK.customChain
    ? { name: NETWORK.brandName, logo: NETWORK.brandLogo, mark: NETWORK.brandLogo, chainId: NETWORK.chainId, explorerUrl: NETWORK.explorerUrl }
    : { name: "Asset Chain", logo: "/logos/assetchain.webp", mark: "/partners/assetchain-mark.webp", chainId: NETWORK.chainId, explorerUrl: NETWORK.explorerUrl },
];
