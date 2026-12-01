import type { Address } from "viem";

/**
 * Build-time network selection. VITE_NETWORK=testnet (default) or mainnet.
 * The same code builds two separate sites; testnet stays the default so the
 * live testnet build is unchanged when VITE_NETWORK is not set.
 */
export type NetworkName = "testnet" | "mainnet";
export type FeeTokenSymbol = "USDC" | "USDT";

export type FrontendNetwork = {
  name: NetworkName;
  isTestnet: boolean;
  /** Value the backend uses in quotes and payment intents. */
  submissionNetwork: "TESTNET" | "MAINNET";
  chainId: number;
  /** Name shown to wallets when adding the chain. */
  chainName: string;
  /** Human-readable name used in UI copy. */
  label: string;
  /** Short badge text, e.g. "Testnet". */
  shortLabel: string;
  rpcUrl: string;
  explorerUrl: string;
  explorerName: string;
  feeToken: {
    symbol: FeeTokenSymbol;
    address: Address;
    /** Known decimals, or null when they are read on-chain at start-up. */
    decimals: number | null;
    /** AssetOracleMarketManager.Stablecoin enum value: USDC = 0, USDT = 1. */
    stablecoinIndex: 0 | 1;
  };
  marketManagerAddress: Address | null;
  /** Quick Rounds (5-minute BTC up/down) contract. Null hides the Quick Rounds tab. */
  quickRoundsAddress: Address | null;
  /**
   * Testnet only (VITE_TESTNET_QUICK_ROUNDS_ONLY=true, with a Quick Rounds address): the public site shows Quick
   * Rounds only. Normal market lists and proposing are hidden; direct market links, My proposals and the admin
   * dashboard keep working, so the team can still run a private test market.
   */
  quickRoundsOnly: boolean;
  /**
   * Markets V5 charges the settlement fee on the winners' profit (the losing side's pool); the live testnet's V3
   * charges it on the whole pool. True on mainnet and on a testnet build pointed at the V5 trial manager.
   */
  settlementFeeOnProfit: boolean;
  /** ProposalFeeEscrow (version 2, with the 14-day reclaim). Null hides the reclaim button. */
  proposalEscrowAddress: Address | null;
  /** The bot's public wallet address (never a key). Used to check its refund permission. */
  automationWalletAddress: Address | null;
  apiBaseUrl: string | null;
  siteUrl: string;
};

type Env = Record<string, string | boolean | undefined>;

/** Live Enugu testnet manager, version 3 (deployed 18 Nov 2026, block 4557849). */
export const TESTNET_MARKET_MANAGER_ADDRESS = "0x1Cdc838bfF36b3AF7b4AF0243bc01F3c3aE319D3" as Address;
/** ProposalFeeEscrow version 2 (deployed with the version-3 manager, block 4557868). */
export const TESTNET_PROPOSAL_ESCROW_ADDRESS: Address | null = "0x5638a6186F0969c1992593cA0dE34473360504fc";
export const TESTNET_API_URL = "https://asset-oracle-testnet-backend.onrender.com";

const isAddressLike = (value: string | undefined): value is Address =>
  typeof value === "string" && /^0x[0-9a-fA-F]{40}$/.test(value.trim());

export function resolveNetworkName(env: Env): NetworkName {
  const raw = typeof env.VITE_NETWORK === "string" ? env.VITE_NETWORK.trim().toLowerCase() : "";
  if (!raw) return "testnet";
  if (raw === "testnet" || raw === "mainnet") return raw;
  throw new Error(`Unsupported VITE_NETWORK "${env.VITE_NETWORK}". Use "testnet" or "mainnet".`);
}

export function buildNetwork(env: Env): FrontendNetwork {
  const name = resolveNetworkName(env);
  const str = (key: string) => (typeof env[key] === "string" ? (env[key] as string).trim() : "") || undefined;

  if (name === "testnet") {
    return {
      name,
      isTestnet: true,
      submissionNetwork: "TESTNET",
      chainId: 42421,
      chainName: "Asset Chain Testnet",
      label: "Asset Chain Enugu Testnet",
      shortLabel: "Testnet",
      rpcUrl: "https://enugu-rpc.assetchain.org",
      explorerUrl: "https://scan-testnet.assetchain.org",
      explorerName: "Asset Chain Testnet Explorer",
      feeToken: {
        symbol: "USDC",
        address: "0xc33741fddEBeA854d265db6F9707900Efb0211a2",
        decimals: 6,
        stablecoinIndex: 0,
      },
      // Optional isolated V5 trial manager; unset keeps the existing V3 testnet configuration unchanged.
      marketManagerAddress: isAddressLike(str("VITE_TESTNET_MARKET_MANAGER_ADDRESS"))
        ? str("VITE_TESTNET_MARKET_MANAGER_ADDRESS") as Address
        : TESTNET_MARKET_MANAGER_ADDRESS,
      settlementFeeOnProfit: isAddressLike(str("VITE_TESTNET_MARKET_MANAGER_ADDRESS")),
      quickRoundsAddress: isAddressLike(str("VITE_TESTNET_QUICK_ROUNDS_ADDRESS")) ? str("VITE_TESTNET_QUICK_ROUNDS_ADDRESS") as Address : null,
      quickRoundsOnly: isAddressLike(str("VITE_TESTNET_QUICK_ROUNDS_ADDRESS")) && str("VITE_TESTNET_QUICK_ROUNDS_ONLY") === "true",
      proposalEscrowAddress: TESTNET_PROPOSAL_ESCROW_ADDRESS,
      automationWalletAddress: "0xc476bcbbF4ebF0D11AfA513B19b70e1f1A1Af39E",
      apiBaseUrl: str("VITE_API_URL") ?? TESTNET_API_URL,
      // Testnet is served only from testnet.assetoracleapp.xyz.
      siteUrl: "https://testnet.assetoracleapp.xyz",
    };
  }

  const manager = str("VITE_MARKET_MANAGER_ADDRESS");
  return {
    name,
    isTestnet: false,
    submissionNetwork: "MAINNET",
    chainId: 42420,
    chainName: "Asset Chain Mainnet",
    label: "Asset Chain Mainnet",
    shortLabel: "Mainnet",
    rpcUrl: "https://mainnet-rpc.assetchain.org",
    explorerUrl: "https://scan.assetchain.org",
    explorerName: "Asset Chain Explorer",
    feeToken: {
      symbol: "USDT",
      address: "0x26E490d30e73c36800788DC6d6315946C4BbEa24",
      decimals: null,
      stablecoinIndex: 1,
    },
    marketManagerAddress: isAddressLike(manager) ? manager : null,
    settlementFeeOnProfit: true,
    quickRoundsAddress: isAddressLike(str("VITE_QUICK_ROUNDS_ADDRESS")) ? str("VITE_QUICK_ROUNDS_ADDRESS") as Address : null,
    quickRoundsOnly: false,
    proposalEscrowAddress: isAddressLike(str("VITE_PROPOSAL_ESCROW_ADDRESS")) ? str("VITE_PROPOSAL_ESCROW_ADDRESS") as Address : null,
    automationWalletAddress: isAddressLike(str("VITE_AUTOMATION_WALLET_ADDRESS")) ? str("VITE_AUTOMATION_WALLET_ADDRESS") as Address : null,
    // No fallback: a mainnet build must never talk to the testnet API.
    apiBaseUrl: str("VITE_API_URL") ?? null,
    siteUrl: "https://assetoracleapp.xyz",
  };
}

/** Problems that make a build unusable; vite.config.ts fails a mainnet build on any of these. */
export function networkBuildErrors(env: Env): string[] {
  const network = buildNetwork(env);
  if (network.isTestnet) return [];
  const errors: string[] = [];
  if (!network.apiBaseUrl) errors.push("VITE_API_URL is required when VITE_NETWORK=mainnet.");
  if (!network.marketManagerAddress) errors.push("VITE_MARKET_MANAGER_ADDRESS (the mainnet AssetOracleMarketManager) is required when VITE_NETWORK=mainnet.");
  return errors;
}

const viteEnv: Env = ((import.meta as unknown as { env?: Env }).env) ?? {};

/** The network this bundle was built for. */
export const NETWORK: FrontendNetwork = buildNetwork(viteEnv);

let loadedDecimals: number | null = NETWORK.feeToken.decimals;

/** Fee-token decimals. On mainnet they are read on-chain before the app renders (see main.tsx). */
export function feeTokenDecimals(): number {
  if (loadedDecimals === null) {
    throw new Error(`${NETWORK.feeToken.symbol} decimals have not been read from ${NETWORK.label} yet.`);
  }
  return loadedDecimals;
}

/** Reads decimals() from the fee token over JSON-RPC (mainnet), caching the result. Testnet uses its pinned value. */
export async function ensureFeeTokenDecimals(fetchImpl: typeof fetch = fetch, network: FrontendNetwork = NETWORK): Promise<number> {
  if (network === NETWORK && loadedDecimals !== null) return loadedDecimals;
  const call = async (method: string, params: unknown[]) => {
    const response = await fetchImpl(network.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const body = await response.json() as { result?: string; error?: { message?: string } };
    if (!response.ok || body.error || typeof body.result !== "string") {
      throw new Error(body.error?.message || `RPC ${method} failed.`);
    }
    return body.result;
  };
  const chainId = Number.parseInt(await call("eth_chainId", []), 16);
  if (chainId !== network.chainId) throw new Error(`RPC reports chain ${chainId}; expected ${network.label} (${network.chainId}).`);
  // decimals() selector 0x313ce567
  const raw = await call("eth_call", [{ to: network.feeToken.address, data: "0x313ce567" }, "latest"]);
  const decimals = Number.parseInt(raw, 16);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error(`Invalid ${network.feeToken.symbol} decimals response.`);
  if (network.feeToken.decimals !== null && decimals !== network.feeToken.decimals) {
    throw new Error(`On-chain ${network.feeToken.symbol} decimals (${decimals}) do not match the pinned value.`);
  }
  if (network === NETWORK) loadedDecimals = decimals;
  return decimals;
}

/** Whole-token amount in atomic units for the fee token, e.g. 10 -> 10 * 10^decimals. */
export function wholeTokens(amount: bigint, decimals: number = feeTokenDecimals()): bigint {
  return amount * 10n ** BigInt(decimals);
}

export const explorerTxUrl = (hash: string, network: FrontendNetwork = NETWORK) => `${network.explorerUrl}/tx/${hash}`;
export const explorerAddressUrl = (address: string, network: FrontendNetwork = NETWORK) => `${network.explorerUrl}/address/${address}`;

export type FeePayment = {
  network: string; token: string; tokenAddress: string; tokenDecimals: number; amountAtomic: string;
};

/**
 * True when a server quote / payment intent is exactly the 10-token fee for this build's
 * network: TESTNET + USDC on Enugu, MAINNET + USDT on mainnet, pinned token address,
 * and decimals that match the on-chain value read by the app.
 */
export function isExpectedFeePayment(
  payment: FeePayment,
  network: FrontendNetwork = NETWORK,
  decimals: number = feeTokenDecimals(),
): boolean {
  return payment.network === network.submissionNetwork &&
    payment.token === network.feeToken.symbol &&
    payment.tokenAddress.toLowerCase() === network.feeToken.address.toLowerCase() &&
    payment.tokenDecimals === decimals &&
    payment.amountAtomic === wholeTokens(10n, decimals).toString();
}
