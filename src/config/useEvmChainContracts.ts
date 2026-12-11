import { useQuery } from "@tanstack/react-query";
import { useChainId, usePublicClient } from "wagmi";
import { API_BASE_URL } from "./env";
import { NETWORK } from "./network";
import { productionChainById } from "./productionChainRegistry";

const erc20MetadataAbi = [
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "string" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
] as const;

/**
 * Resolves mainnet contracts strictly from the connected wallet chain.
 * Testnet stays on its existing build-time configuration and never enters this path.
 * A chain is usable only after the manager/token bytecode, token metadata and
 * backend chain-readiness endpoint all agree.
 */
export function useEvmChainContracts(feeTokenSymbol: string) {
  const walletChainId = useChainId();
  const chainId = NETWORK.isTestnet ? NETWORK.chainId : walletChainId;
  const publicClient = usePublicClient({ chainId });
  const configured = NETWORK.isTestnet ? undefined : productionChainById(chainId);
  const deployment = configured ? {
    chain: configured,
    marketManagerAddress: configured.contracts.marketManager,
    feeToken: configured.feeToken,
    verifyAddress: configured.contracts.verify,
    positionExchangeAddress: configured.contracts.positionExchange,
    parlayAddress: configured.contracts.parlay,
    resultsAddress: configured.contracts.results,
  } : null;

  const verification = useQuery({
    queryKey: ["evm-chain-contract-verification", chainId, deployment?.marketManagerAddress, deployment?.feeToken.address, deployment?.verifyAddress, deployment?.positionExchangeAddress, deployment?.parlayAddress, deployment?.resultsAddress],
    enabled: Boolean(!NETWORK.isTestnet && API_BASE_URL && publicClient && deployment && feeTokenSymbol.toUpperCase() === deployment.feeToken.symbol),
    queryFn: async () => {
      if (!publicClient || !deployment) throw new Error("Selected chain deployment is unavailable.");
      const actualChainId = await publicClient.getChainId();
      if (actualChainId !== chainId) throw new Error(`Wallet RPC returned chain ${actualChainId}; expected ${chainId}.`);
      const readinessResponse = await fetch(`${API_BASE_URL}/api/health/chains/${chainId}/readiness`, {
        headers: { Accept: "application/json" },
      });
      if (!readinessResponse.ok) throw new Error(`Backend chain readiness check failed (${readinessResponse.status}).`);
      const readiness = await readinessResponse.json() as { ready?: boolean; status?: string; checks?: Record<string, unknown>; error?: string };
      if (readiness.status !== "ready") {
        throw new Error(typeof readiness.error === "string" ? readiness.error : "Backend has not marked this chain ready.");
      }
      const contractEntries = Object.entries(deployment.chain.contracts) as Array<[keyof typeof deployment.chain.contracts, `0x${string}`]>;
      const contractCode = await Promise.all([
        ...contractEntries.map(async ([name, address]) => [name, await publicClient.getBytecode({ address })] as const),
        ["feeToken", await publicClient.getBytecode({ address: deployment.feeToken.address })] as const,
      ]);
      const missingContracts = contractCode.filter(([, code]) => !code || code === "0x").map(([name]) => name);
      if (missingContracts.length) throw new Error(`Configured ${missingContracts.join(", ")} contract(s) have no bytecode on chain ${chainId}.`);
      const [symbol, decimals] = await Promise.all([
        publicClient.readContract({ address: deployment.feeToken.address, abi: erc20MetadataAbi, functionName: "symbol" }),
        publicClient.readContract({ address: deployment.feeToken.address, abi: erc20MetadataAbi, functionName: "decimals" }),
      ]);
      if (symbol.trim().toUpperCase() !== deployment.feeToken.symbol || symbol.trim().toUpperCase() !== feeTokenSymbol.toUpperCase()) {
        throw new Error(`USDT symbol mismatch: expected ${deployment.feeToken.symbol}, contract reports ${symbol}.`);
      }
      if (decimals !== deployment.feeToken.decimals) {
        throw new Error(`USDT decimals mismatch: expected ${deployment.feeToken.decimals}, contract reports ${decimals}.`);
      }
      return { chainId: actualChainId, feeTokenSymbol: symbol, feeTokenDecimals: decimals, readiness };
    },
    staleTime: 60_000,
    retry: 1,
  });

  return {
    chainId,
    deployment,
    verification,
    isSupported: Boolean(deployment),
    isConfigured: Boolean(deployment),
    isVerified: Boolean(verification.data && !verification.error),
    verificationError: verification.error,
    feeTokenDecimals: verification.data?.feeTokenDecimals ?? null,
  };
}
