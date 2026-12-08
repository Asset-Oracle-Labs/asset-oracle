import type { Address } from "viem";

export type FrontendEvmChain = {
  key: string;
  chainId: number;
  name: string;
  environment: "mainnet" | "testnet";
  rpcUrls: readonly string[];
  explorerUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  confirmations: number;
  contracts: Readonly<Record<string, Address>>;
  tokens: Readonly<Record<string, { symbol: string; address: Address; decimals: number | null }>>;
  enabled: boolean;
  default: boolean;
};

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HTTPS = /^https:\/\//;

function parseRegistry(raw: string | undefined): readonly FrontendEvmChain[] {
  if (!raw?.trim()) return [];
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("VITE_EVM_CHAINS_JSON must be valid JSON."); }
  if (!Array.isArray(value) || value.length === 0) throw new Error("VITE_EVM_CHAINS_JSON must be a non-empty array.");
  const ids = new Set<number>();
  const keys = new Set<string>();
  const chains = value.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error("Every frontend EVM chain must be an object.");
    const item = entry as Record<string, unknown>;
    const key = String(item.key ?? "").trim().toLowerCase();
    const chainId = Number(item.chainId);
    if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(key) || !Number.isSafeInteger(chainId) || chainId <= 0) {
      throw new Error("Each frontend chain needs a valid key and positive integer chainId.");
    }
    if (ids.has(chainId) || keys.has(key)) throw new Error("Frontend EVM chain keys and chainIds must be unique.");
    ids.add(chainId); keys.add(key);
    if (item.environment !== "mainnet" && item.environment !== "testnet") throw new Error(`Invalid environment for ${key}.`);
    const rpcUrls = item.rpcUrls;
    if (!Array.isArray(rpcUrls) || rpcUrls.length === 0 || rpcUrls.some((url) => typeof url !== "string" || !HTTPS.test(url))) {
      throw new Error(`${key} requires HTTPS RPC URLs.`);
    }
    if (typeof item.explorerUrl !== "string" || !HTTPS.test(item.explorerUrl)) throw new Error(`${key} requires an HTTPS explorerUrl.`);
    const native = item.nativeCurrency as Record<string, unknown> | undefined;
    if (!native || typeof native.name !== "string" || typeof native.symbol !== "string") throw new Error(`${key} needs native currency metadata.`);
    const nativeDecimals = Number(native.decimals ?? 18);
    if (!Number.isInteger(nativeDecimals) || nativeDecimals < 0 || nativeDecimals > 36) throw new Error(`Invalid native currency decimals for ${key}.`);
    const confirmations = Number(item.confirmations ?? 3);
    if (!Number.isInteger(confirmations) || confirmations < 1 || confirmations > 10000) throw new Error(`Invalid confirmation count for ${key}.`);
    const contracts = (item.contracts ?? {}) as Record<string, unknown>;
    for (const [name, contractAddress] of Object.entries(contracts)) {
      if (contractAddress && !ADDRESS.test(String(contractAddress))) throw new Error(`Invalid ${key} contract address: ${name}.`);
    }
    const tokensRaw = (item.tokens ?? {}) as Record<string, unknown>;
    const tokens: Record<string, { symbol: string; address: Address; decimals: number | null }> = {};
    for (const [symbol, tokenValue] of Object.entries(tokensRaw)) {
      if (!tokenValue || typeof tokenValue !== "object") throw new Error(`Invalid ${key} token: ${symbol}.`);
      const token = tokenValue as Record<string, unknown>;
      const decimals = token.decimals === null || token.decimals === undefined ? null : Number(token.decimals);
      if (typeof token.address !== "string" || !ADDRESS.test(token.address)) throw new Error(`Invalid ${key} token address: ${symbol}.`);
      if (decimals !== null && (!Number.isInteger(decimals) || decimals < 0 || decimals > 36)) throw new Error(`Invalid ${key} token decimals: ${symbol}.`);
      tokens[symbol.toUpperCase()] = { symbol: symbol.toUpperCase(), address: token.address as Address, decimals };
    }
    return {
      key, chainId, name: String(item.name ?? key), environment: item.environment as "mainnet" | "testnet",
      rpcUrls: rpcUrls as string[], explorerUrl: item.explorerUrl,
      nativeCurrency: { name: native.name, symbol: native.symbol, decimals: nativeDecimals },
      confirmations, contracts: contracts as Record<string, Address>, tokens,
      enabled: item.enabled !== false, default: item.default === true,
    };
  }).filter((chain) => chain.enabled);
  if (chains.filter((chain) => chain.default).length !== 1) throw new Error("VITE_EVM_CHAINS_JSON must contain exactly one enabled default chain.");
  return chains;
}

/**
 * Optional client-side mirror of the server registry. Keep provider credentials out of this JSON;
 * browser RPC URLs are public endpoints only. The application remains single-chain until every
 * feature has been migrated to consume a selected chain context.
 */
export const FRONTEND_EVM_CHAINS = parseRegistry(import.meta.env.VITE_EVM_CHAINS_JSON);

export function frontendEvmChain(chainId: number): FrontendEvmChain | undefined {
  return FRONTEND_EVM_CHAINS.find((chain) => chain.chainId === chainId);
}
