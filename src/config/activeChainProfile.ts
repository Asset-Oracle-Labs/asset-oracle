import type { Address } from "viem";
import { NETWORK, type FrontendNetwork } from "./network";
import { productionChainById } from "./productionChainRegistry";
import { SUPPORTED_CHAINS } from "./chains";

/** What a page needs to show the chain the site is running on: names, explorer, gas token and USDT. */
export type ActiveChainProfile = {
  chainId: number;
  name: string;
  explorerUrl: string;
  rpcUrl: string;
  nativeSymbol: string;
  logo: string;
  feeToken: { symbol: string; address: Address; decimals: number | null };
};

/**
 * Testnet and custom-chain builds always use their one network. Mainnet follows the wallet: Asset Chain, BNB Smart
 * Chain or Base, with each chain's own USDT and explorer; any other chain id falls back to Asset Chain.
 */
export function activeChainProfileFor(walletChainId: number | null | undefined, network: FrontendNetwork = NETWORK): ActiveChainProfile {
  const own: ActiveChainProfile = {
    chainId: network.chainId,
    name: network.chainName,
    explorerUrl: network.explorerUrl,
    rpcUrl: network.rpcUrl,
    nativeSymbol: network.nativeSymbol,
    logo: network.customChain ? network.brandLogo : "/rwa-logo.png",
    feeToken: { symbol: network.feeToken.symbol, address: network.feeToken.address, decimals: network.feeToken.decimals },
  };
  if (network.isTestnet || network.customChain) return own;
  const chain = walletChainId === null || walletChainId === undefined ? undefined : productionChainById(walletChainId);
  if (!chain || chain.chainId === network.chainId) return own;
  return {
    chainId: chain.chainId,
    name: chain.name,
    explorerUrl: chain.explorerUrl,
    rpcUrl: chain.rpcUrl,
    nativeSymbol: chain.nativeCurrency.symbol,
    logo: SUPPORTED_CHAINS.find((supported) => supported.chainId === chain.chainId)?.logo ?? own.logo,
    feeToken: { symbol: chain.feeToken.symbol, address: chain.feeToken.address, decimals: chain.feeToken.decimals },
  };
}
