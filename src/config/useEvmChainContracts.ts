import { useQuery } from "@tanstack/react-query";
import { useChainId, usePublicClient } from "wagmi";
import { API_BASE_URL } from "./env";
import {
  parseEvmChainCatalogue,
  resolveChainContractConfiguration,
  type ChainContractConfiguration,
  type EvmChainCatalogue,
} from "./evmChainRegistry";

const erc20MetadataAbi = [
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "string" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
] as const;

/**
 * Loads the server-owned public mainnet chain catalogue and resolves contracts for
 * the wallet's currently selected chain. Missing deployments fail closed; no
 * Asset Chain contract/token address is reused on BNB or Base.
 */
export function useEvmChainContracts(feeTokenSymbol: string) {
  const chainId = useChainId();
  const publicClient = usePublicClient({ chainId });
  const catalogue = useQuery<EvmChainCatalogue>({
    queryKey: ["evm-chain-catalogue", API_BASE_URL],
    enabled: Boolean(API_BASE_URL),
    queryFn: async ({ signal }) => {
      const response = await fetch(`${API_BASE_URL}/api/health/chains`, {
        signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Chain catalogue request failed (${response.status}).`);
      return parseEvmChainCatalogue(await response.json());
    },
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
  });

  const chain = catalogue.data?.chains.find((item) => item.chainId === chainId);
  const deployment: ChainContractConfiguration | null =
    resolveChainContractConfiguration(chain, feeTokenSymbol);

  const verification = useQuery({
    queryKey: [
      "evm-chain-contract-verification",
      chainId,
      deployment?.marketManagerAddress.toLowerCase() ?? null,
      deployment?.feeToken.address.toLowerCase() ?? null,
      deployment?.feeToken.decimals ?? null,
      deployment?.feeToken.symbol ?? null,
    ],
    enabled: Boolean(publicClient && deployment && deployment.chain.chainId === chainId),
    queryFn: async () => {
      if (!publicClient || !deployment) throw new Error("Selected chain deployment is unavailable.");
      const actualChainId = await publicClient.getChainId();
      if (actualChainId !== chainId) throw new Error(`Wallet RPC returned chain ${actualChainId}; expected ${chainId}.`);
      const [managerCode, tokenCode] = await Promise.all([
        publicClient.getBytecode({ address: deployment.marketManagerAddress }),
        publicClient.getBytecode({ address: deployment.feeToken.address }),
      ]);
      if (!managerCode || managerCode === "0x") throw new Error("Configured market manager has no deployed bytecode on this chain.");
      if (!tokenCode || tokenCode === "0x") throw new Error("Configured fee token has no deployed bytecode on this chain.");
      const [symbol, decimals] = await Promise.all([
        publicClient.readContract({ address: deployment.feeToken.address, abi: erc20MetadataAbi, functionName: "symbol" }),
        publicClient.readContract({ address: deployment.feeToken.address, abi: erc20MetadataAbi, functionName: "decimals" }),
      ]);
      if (symbol.trim().toUpperCase() !== deployment.feeToken.symbol.toUpperCase()) {
        throw new Error(`Fee-token symbol mismatch: registry says ${deployment.feeToken.symbol}, contract reports ${symbol}.`);
      }
      if (deployment.feeToken.decimals !== null && decimals !== deployment.feeToken.decimals) {
        throw new Error(`Fee-token decimals mismatch: registry says ${deployment.feeToken.decimals}, contract reports ${decimals}.`);
      }
      return { chainId: actualChainId, feeTokenSymbol: symbol, feeTokenDecimals: decimals };
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  return {
    chainId,
    catalogue,
    chain,
    deployment,
    verification,
    isSupported: Boolean(chain),
    isConfigured: Boolean(deployment),
    isVerified: Boolean(verification.data && !verification.error),
    verificationError: verification.error,
    feeTokenDecimals: verification.data?.feeTokenDecimals ?? null,
  };
}
