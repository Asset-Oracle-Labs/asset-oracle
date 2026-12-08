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

/** BNB Smart Chain mainnet: Markets V6 and the extras are live there (deployed 7 Dec 2026). */
export const BNB_SMART_CHAIN: SupportedChain = {
  name: "BNB Smart Chain", logo: "/logos/bnbchain.webp", mark: "/partners/bnbchain-mark.webp", chainId: 56, explorerUrl: "https://bscscan.com",
};

const PRIMARY_CHAIN: SupportedChain = NETWORK.customChain
  ? { name: NETWORK.brandName, logo: NETWORK.brandLogo, mark: NETWORK.brandLogo, chainId: NETWORK.chainId, explorerUrl: NETWORK.explorerUrl }
  : { name: "Asset Chain", logo: "/logos/assetchain.webp", mark: "/partners/assetchain-mark.webp", chainId: NETWORK.chainId, explorerUrl: NETWORK.explorerUrl };

/** Pure: the chains to list. Mainnet adds BNB Smart Chain (once); testnet lists only its own chain. */
export function supportedChainsFor(primary: SupportedChain, isTestnet: boolean): SupportedChain[] {
  if (isTestnet || primary.chainId === BNB_SMART_CHAIN.chainId) return [primary];
  return [primary, BNB_SMART_CHAIN];
}

export const SUPPORTED_CHAINS: readonly SupportedChain[] = supportedChainsFor(PRIMARY_CHAIN, NETWORK.isTestnet);
