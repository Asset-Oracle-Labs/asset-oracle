import { useChainId } from "wagmi";
import { feeTokenDecimals } from "./network";
import { activeChainProfileFor, type ActiveChainProfile } from "./activeChainProfile";

export { activeChainProfileFor, type ActiveChainProfile };

/** The chain the site is running on right now (see activeChainProfileFor). */
export function useActiveChainProfile(): ActiveChainProfile {
  return activeChainProfileFor(useChainId());
}

/**
 * USDT decimals for amounts on the site's active chain: 18 on Asset Chain and BNB Smart Chain, 6 on Base.
 * Testnet and custom chains keep the build's own value.
 */
export function useActiveFeeDecimals(): number {
  const profile = useActiveChainProfile();
  return profile.feeToken.decimals ?? feeTokenDecimalsOrDefault();
}

function feeTokenDecimalsOrDefault(): number {
  try { return feeTokenDecimals(); } catch { return 6; }
}
