import type { Address } from "viem";

export type FrontendEvmChain = {
  key: string;
  chainId: number;
  name: string;
  environment: "mainnet";
  /** Public catalogue responses intentionally omit RPC URLs. */
  rpcUrls?: readonly string[];
  explorerUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  confirmations: number;
  contracts: Readonly<Record<string, Address>>;
  tokens: Readonly<Record<string, { symbol: string; address: Address; decimals: number | null }>>;
  enabled: boolean;
  default: boolean;
};

export type EvmChainCatalogue = {
  defaultChainId: number;
  chains: readonly FrontendEvmChain[];
};

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HTTPS = /^https:\/\//;

function parseChain(item: unknown): FrontendEvmChain {
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Every frontend EVM chain must be an object.");
  const raw = item as Record<string, unknown>;
  const key = String(raw.key ?? "").trim().toLowerCase();
  const chainId = Number(raw.chainId);
  if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(key) || !Number.isSafeInteger(chainId) || chainId <= 0) {
    throw new Error("Each frontend chain needs a valid key and positive integer chainId.");
  }
  if (raw.environment !== "mainnet") throw new Error(`Only mainnet EVM chains are supported by this registry (${key}).`);
  if (typeof raw.name !== "string" || !raw.name.trim()) throw new Error(`${key} requires a name.`);
  if (typeof raw.explorerUrl !== "string" || !HTTPS.test(raw.explorerUrl)) throw new Error(`${key} requires an HTTPS explorerUrl.`);
  const rpcRaw = raw.rpcUrls;
  if (rpcRaw !== undefined && (!Array.isArray(rpcRaw) || rpcRaw.some((url) => typeof url !== "string" || !HTTPS.test(url)))) {
    throw new Error(`${key} contains an invalid public RPC URL.`);
  }
  const native = raw.nativeCurrency as Record<string, unknown> | undefined;
  if (!native || typeof native.name !== "string" || typeof native.symbol !== "string" || !native.name.trim() || !native.symbol.trim()) {
    throw new Error(`${key} needs native currency metadata.`);
  }
  const nativeDecimals = Number(native.decimals ?? 18);
  if (!Number.isInteger(nativeDecimals) || nativeDecimals < 0 || nativeDecimals > 36) throw new Error(`Invalid native currency decimals for ${key}.`);
  const confirmations = Number(raw.confirmations ?? 3);
  if (!Number.isInteger(confirmations) || confirmations < 1 || confirmations > 10000) throw new Error(`Invalid confirmation count for ${key}.`);

  const contractsRaw = (raw.contracts ?? {}) as Record<string, unknown>;
  const contracts: Record<string, Address> = {};
  for (const [name, value] of Object.entries(contractsRaw)) {
    if (value === null || value === undefined || value === "") continue;
    if (typeof value !== "string" || !ADDRESS.test(value)) throw new Error(`Invalid ${key} contract address: ${name}.`);
    contracts[name] = value as Address;
  }

  const tokensRaw = (raw.tokens ?? {}) as Record<string, unknown>;
  const tokens: Record<string, { symbol: string; address: Address; decimals: number | null }> = {};
  for (const [symbol, tokenValue] of Object.entries(tokensRaw)) {
    if (!tokenValue || typeof tokenValue !== "object" || Array.isArray(tokenValue)) throw new Error(`Invalid ${key} token: ${symbol}.`);
    const token = tokenValue as Record<string, unknown>;
    const decimals = token.decimals === null || token.decimals === undefined ? null : Number(token.decimals);
    if (typeof token.address !== "string" || !ADDRESS.test(token.address)) throw new Error(`Invalid ${key} token address: ${symbol}.`);
    if (decimals !== null && (!Number.isInteger(decimals) || decimals < 0 || decimals > 36)) throw new Error(`Invalid ${key} token decimals: ${symbol}.`);
    tokens[symbol.toUpperCase()] = { symbol: symbol.toUpperCase(), address: token.address as Address, decimals };
  }

  return {
    key, chainId, name: raw.name, environment: "mainnet",
    ...(Array.isArray(rpcRaw) ? { rpcUrls: rpcRaw as string[] } : {}),
    explorerUrl: raw.explorerUrl,
    nativeCurrency: { name: native.name, symbol: native.symbol, decimals: nativeDecimals },
    confirmations, contracts, tokens,
    enabled: raw.enabled !== false, default: raw.default === true,
  };
}

/** Validate the public GET /api/health/chains response without trusting its contents. */
export function parseEvmChainCatalogue(value: unknown): EvmChainCatalogue {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid EVM chain catalogue response.");
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.chains) || raw.chains.length === 0) throw new Error("EVM chain catalogue must contain at least one chain.");
  const all = raw.chains.map(parseChain);
  const ids = new Set<number>();
  const keys = new Set<string>();
  for (const chain of all) {
    if (ids.has(chain.chainId) || keys.has(chain.key)) throw new Error("EVM chain keys and chainIds must be unique.");
    ids.add(chain.chainId);
    keys.add(chain.key);
  }
  const chains = all.filter((chain) => chain.enabled);
  const defaultChainId = Number(raw.defaultChainId);
  if (!Number.isSafeInteger(defaultChainId) || !chains.some((chain) => chain.chainId === defaultChainId)) {
    throw new Error("EVM chain catalogue defaultChainId must identify an enabled chain.");
  }
  if (chains.filter((chain) => chain.default).length !== 1 || !chains.some((chain) => chain.default && chain.chainId === defaultChainId)) {
    throw new Error("EVM chain catalogue must identify exactly one enabled default chain.");
  }
  return { defaultChainId, chains };
}

/** The legacy build-time mirror is retained for local development and backward compatibility. */
export const FRONTEND_EVM_CHAINS: readonly FrontendEvmChain[] = (() => {
  const raw = (import.meta as ImportMeta & { env?: ImportMetaEnv }).env?.VITE_EVM_CHAINS_JSON;
  if (!raw?.trim()) return [];
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("VITE_EVM_CHAINS_JSON must be valid JSON."); }
  return parseEvmChainCatalogue({
    defaultChainId: Array.isArray(value) ? (value.find((item) => item && typeof item === "object" && (item as Record<string, unknown>).default === true) as Record<string, unknown> | undefined)?.chainId : undefined,
    chains: value,
  }).chains;
})();

export function frontendEvmChain(chainId: number, chains: readonly FrontendEvmChain[] = FRONTEND_EVM_CHAINS): FrontendEvmChain | undefined {
  return chains.find((chain) => chain.chainId === chainId && chain.enabled);
}

export type ChainContractConfiguration = {
  chain: FrontendEvmChain;
  marketManagerAddress: Address;
  feeToken: { symbol: string; address: Address; decimals: number | null };
  verifyAddress: Address | null;
  proposalEscrowAddress: Address | null;
  positionExchangeAddress: Address | null;
  parlayAddress: Address | null;
  resultsAddress: Address | null;
};

/** Resolve only explicitly published deployments. No Asset Chain address is ever used as a fallback. */
export function resolveChainContractConfiguration(
  chain: FrontendEvmChain | undefined,
  feeTokenSymbol: string,
): ChainContractConfiguration | null {
  if (!chain) return null;
  const marketManagerAddress = chain.contracts.marketManager;
  const feeToken = chain.tokens[feeTokenSymbol.toUpperCase()];
  if (!marketManagerAddress || !feeToken) return null;
  return {
    chain,
    marketManagerAddress,
    feeToken,
    verifyAddress: chain.contracts.verify ?? null,
    proposalEscrowAddress: chain.contracts.proposalEscrow ?? null,
    positionExchangeAddress: chain.contracts.positionExchange ?? null,
    parlayAddress: chain.contracts.parlay ?? null,
    resultsAddress: chain.contracts.results ?? null,
  };
}
