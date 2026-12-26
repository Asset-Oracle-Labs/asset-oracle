import { useReadContract } from "wagmi";
import type { Address } from "viem";
import { NETWORK } from "../config/network";
import { tradingFeeBpsOrFallback } from "../utils/stakeFee";

const TRADING_FEE_ABI = [
  { type: "function", name: "tradingFeeBps", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

/**
 * The trading fee the market contract charges on top of each stake, read from the contract itself (1% on Markets V5
 * and V6, 2% on Markets V7). Until it answers, the network's fallback (2% on mainnet) keeps approvals from falling short.
 */
export function useTradingFeeBps(manager: Address | string | null | undefined, chainId: number, enabled = true): bigint {
  const read = useReadContract({
    address: (manager ?? undefined) as Address | undefined,
    abi: TRADING_FEE_ABI,
    functionName: "tradingFeeBps",
    chainId,
    query: { enabled: Boolean(manager) && enabled, staleTime: 3_600_000 },
  });
  return tradingFeeBpsOrFallback(read.data, NETWORK.isTestnet);
}
