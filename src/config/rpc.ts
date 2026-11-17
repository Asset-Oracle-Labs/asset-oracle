import { createPublicClient, fallback, http } from "viem";
import { assetChain } from "./assetChain";
import { NETWORK } from "./network";

/**
 * Shared read transport for every frontend role (users, creators, validators and admins).
 * The optional fallback is configured with VITE_RPC_FALLBACK_URL. Keep the primary
 * Asset Chain endpoint first; only fail over after transport errors / rate limits.
 * Wallet signing and transaction submission still go through the connected wallet.
 */
const transports = NETWORK.rpcUrls.map((url) =>
  http(url, { timeout: 12_000, retryCount: 0 }),
);

export const assetChainTransport = fallback(transports, {
  rank: false,
  retryCount: 1,
  retryDelay: 750,
});

export const assetChainPublicClient = createPublicClient({
  chain: assetChain,
  transport: assetChainTransport,
});
