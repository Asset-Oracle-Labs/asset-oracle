import { NETWORK } from "./network";

/** API base URL for the selected network (VITE_API_URL overrides; required on mainnet). */
export const API_BASE_URL = NETWORK.apiBaseUrl ?? "";
export const ASSET_CHAIN_RPC_URL = NETWORK.rpcUrl;
export const ASSET_CHAIN_RPC_URLS = NETWORK.rpcUrls;
export const SITE_URL = NETWORK.siteUrl;
