import { defineChain } from "viem";
import { ASSET_CHAIN_RPC_URL } from "./env";
import { NETWORK } from "./network";

export const ASSET_CHAIN_ID = NETWORK.chainId;

/** The chain this build targets: Asset Chain testnet 42421 or mainnet 42420 (or a VITE_CUSTOM_CHAIN_* chain). */
export const assetChain = defineChain({
  id: NETWORK.chainId,
  name: NETWORK.chainName,
  nativeCurrency: {
    name: NETWORK.customChain ? NETWORK.nativeSymbol : "Real World Asset",
    symbol: NETWORK.nativeSymbol,
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [ASSET_CHAIN_RPC_URL],
    },
  },
  blockExplorers: {
    default: {
      name: NETWORK.explorerName,
      url: NETWORK.explorerUrl,
    },
  },
  testnet: NETWORK.isTestnet,
});
