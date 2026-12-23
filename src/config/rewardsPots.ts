import type { Address } from "viem";
import { NETWORK, feeTokenDecimals } from "./network";
import { PRODUCTION_CHAIN_REGISTRY } from "./productionChainRegistry";

/**
 * Rewards pot (AssetOracleRewardsPot) per chain, set at build time once the next mainnet contracts are deployed:
 * VITE_REWARDS_POT_42420, VITE_REWARDS_POT_56, VITE_REWARDS_POT_8453 (and VITE_REWARDS_POT_42421 for a testnet check).
 * With none set, the dashboard shows earnings but no Claim button.
 */
const env = import.meta.env as Record<string, string | undefined>;
const raw: Record<number, string | undefined> = {
  42420: env.VITE_REWARDS_POT_42420,
  56: env.VITE_REWARDS_POT_56,
  8453: env.VITE_REWARDS_POT_8453,
  42421: env.VITE_REWARDS_POT_42421,
};

export function rewardsPotFor(chainId: number): Address | null {
  const value = raw[chainId]?.trim();
  return value && /^0x[0-9a-fA-F]{40}$/.test(value) ? (value as Address) : null;
}

/** Every chain with a rewards pot set at build time, with its pot. */
export function configuredRewardsPots(): { chainId: number; pot: Address }[] {
  return Object.keys(raw).map(Number).flatMap((chainId) => {
    const pot = rewardsPotFor(chainId);
    return pot ? [{ chainId, pot }] : [];
  });
}

export function chainNameFor(chainId: number): string {
  return Object.values(PRODUCTION_CHAIN_REGISTRY).find((chain) => chain.chainId === chainId)?.name ?? NETWORK.label;
}

/** USDT decimals on that chain (they differ: 18 on Asset Chain and BNB Chain, 6 on Base). */
export function rewardTokenDecimals(chainId: number): number {
  const production = Object.values(PRODUCTION_CHAIN_REGISTRY).find((chain) => chain.chainId === chainId);
  if (production) return production.feeToken.decimals;
  try { return feeTokenDecimals(); } catch { return 6; }
}

export const REWARDS_POT_ABI = [
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [{ name: "weekId", type: "uint256" }, { name: "amount", type: "uint256" }, { name: "proof", type: "bytes32[]" }], outputs: [] },
  { type: "function", name: "hasClaimed", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "frozen", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ name: "", type: "bool" }] },
] as const;
