import { useQuery } from "@tanstack/react-query";
import { useChainId } from "wagmi";
import { API_BASE_URL } from "./env";
import {
  parseEvmChainCatalogue,
  resolveChainContractConfiguration,
  type ChainContractConfiguration,
  type EvmChainCatalogue,
} from "./evmChainRegistry";

/**
 * Loads the server-owned public mainnet chain catalogue and resolves contracts for
 * the wallet's currently selected chain. Missing deployments fail closed; no
 * Asset Chain contract/token address is reused on BNB or Base.
 */
export function useEvmChainContracts(feeTokenSymbol: string) {
  const chainId = useChainId();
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

  return {
    chainId,
    catalogue,
    chain,
    deployment,
    isSupported: Boolean(chain),
    isConfigured: Boolean(deployment),
  };
}
