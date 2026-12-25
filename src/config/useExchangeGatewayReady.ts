import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { AGENT_ALLOWANCE_CONTRACTS, agentGatewayAbi, exchangeApprovalReady } from "./agentAllowance";

/**
 * Final audit AUD-M3: whether the site may ask a person to approve the exchange (setPositionOperator) on a chain.
 * On the next contract version, the exchange's one-time agent gateway can move approved positions, so the approval
 * waits until the exchange reports this chain's own Agent Allowance contract as its gateway.
 */
export function useExchangeGatewayReady(chainId: number | undefined, exchange: Address | undefined): boolean {
  const configured = chainId === undefined ? undefined : AGENT_ALLOWANCE_CONTRACTS[chainId];
  const read = useReadContract({
    address: exchange, abi: agentGatewayAbi, functionName: "agentGateway", chainId,
    query: { enabled: Boolean(exchange), retry: 1, staleTime: 60_000 },
  });
  return exchangeApprovalReady(configured, { status: read.status, data: read.data });
}
