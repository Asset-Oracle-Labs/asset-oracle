import type { Address } from "viem";

/**
 * Authoritative deployed-contract registry for supported production EVM networks.
 * Keep chain IDs, explorers, contract deployments and fee-token metadata here.
 * Testnet deployments are intentionally excluded and remain configured by network.ts.
 */
export type ProductionChainKey = "asset" | "bnb" | "base";

export type ProductionChainDeployment = {
  key: ProductionChainKey;
  name: string;
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  explorerName: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  contracts: {
    verify: Address;
    marketManager: Address;
    positionExchange: Address;
    parlay: Address;
    results: Address;
  };
  feeToken: { symbol: "USDT"; address: Address; decimals: number };
};

export const PRODUCTION_CHAIN_REGISTRY: Readonly<Record<ProductionChainKey, ProductionChainDeployment>> = {
  asset: {
    key: "asset",
    name: "Asset Chain",
    chainId: 42420,
    rpcUrl: "https://mainnet-rpc.assetchain.org",
    explorerUrl: "https://scan.assetchain.org",
    explorerName: "Asset Chain Explorer",
    nativeCurrency: { name: "RWA", symbol: "RWA", decimals: 18 },
    // The next contract set (Verify V2, Markets V7, Exchange V2, Parlay V2), deployed 26 Dec 2026 and owned by the
    // owner timelock. The earlier set (Markets V6 0xeEAd…4c37) is retired on Asset Chain.
    contracts: {
      verify: "0xf0DB0862885b34D392fAE9230c2DaCdCE31629D8",
      marketManager: "0x2a6f4131c498A9ab0d87f282cAD0d09Ac155D8Be",
      positionExchange: "0xd12D6D523a17CD4DFE6B3f19a22Bc0c8D92A5B5B",
      parlay: "0xa95fDd36a5eE22F95c73015E367382aa988fc1eC",
      results: "0x7c7f382843C37978065c97a0822b40144014d560",
    },
    feeToken: { symbol: "USDT", address: "0x26E490d30e73c36800788DC6d6315946C4BbEa24", decimals: 18 },
  },
  bnb: {
    key: "bnb",
    name: "BNB Smart Chain",
    chainId: 56,
    rpcUrl: "https://bsc-dataseed.binance.org",
    explorerUrl: "https://bscscan.com",
    explorerName: "BscScan",
    nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
    contracts: {
      verify: "0x44ffDbf5AC02D7Fe7BcEa91C8Cef3e212203962D",
      marketManager: "0xeEAdC533d97cC4A04c94863cad52b2b098D74c37",
      positionExchange: "0xC02A2621Dae6E6599d69b0773f21890c828f8F37",
      parlay: "0x0286192214244B667Fcd20D98766F9df16e2110b",
      results: "0xA356e98F1fbCad37Cd02889a4107cD8657036D0F",
    },
    feeToken: { symbol: "USDT", address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
  },
  base: {
    key: "base",
    name: "Base",
    chainId: 8453,
    rpcUrl: "https://mainnet.base.org",
    explorerUrl: "https://basescan.org",
    explorerName: "BaseScan",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    contracts: {
      verify: "0xeEAdC533d97cC4A04c94863cad52b2b098D74c37",
      marketManager: "0xA356e98F1fbCad37Cd02889a4107cD8657036D0F",
      positionExchange: "0xdae4D9634cC8Aad285d7E10b896e8fAB2bF9458A",
      parlay: "0x54B6e3BA9FF273B03F5d7DbEEC97c28BE445a4a1",
      results: "0x24cad11c309Cf816981bc67ea5eb492f85291627",
    },
    feeToken: { symbol: "USDT", address: "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2", decimals: 6 },
  },
};

export const PRODUCTION_CHAINS = Object.values(PRODUCTION_CHAIN_REGISTRY);
export function productionChainById(chainId: number): ProductionChainDeployment | undefined {
  return PRODUCTION_CHAINS.find((chain) => chain.chainId === chainId);
}
