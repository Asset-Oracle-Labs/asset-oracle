import { defineChain } from "viem";
import { ASSET_CHAIN_RPC_URL } from "./env";
import { NETWORK } from "./network";

export const ASSET_CHAIN_ID = NETWORK.chainId;

/** The Asset Chain network this build targets (testnet 42421 or mainnet 42420). */
export const assetChain = defineChain({
  id: NETWORK.chainId,
  name: NETWORK.chainName,
  nativeCurrency: {
    name: "Real World Asset",
    symbol: "RWA",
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
