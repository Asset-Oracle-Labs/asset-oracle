import { useMemo, useSyncExternalStore } from "react";
import { useChainId } from "wagmi";
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { createPublicClient, formatUnits, http, isAddress, type Address } from "viem";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { CONFIGURED_CHAIN_ID, assetOracleMarketManagerAddress } from "../contracts/assetOracle";
import { useEvmChainContracts } from "../config/useEvmChainContracts";
import {
  getMyProposals,
  getPersonalReferralStats,
  getPointsLeaderboard,
  getPublicWalletRole,
  getReferralLeaderboard,
  getTotalLeaderboard,
  getWalletAccountData,
  getWalletSession,
  getWalletSessionVersion,
  listPublishedMarkets,
  subscribeWalletSession,
  type StoredMarketProposal,
} from "../markets/marketApi";
import type { DisplayMarket } from "../pages/HomePage";
import { categoryLabel, categorySymbol, formatDate } from "../utils/format";
import { readPersisted, writePersisted } from "./persist";

/**
 * Every page reads its data through these hooks. Data is kept in one shared cache, so a page
 * that was already opened shows its data immediately when the user comes back, and refreshes
 * quietly in the background. Public data is also saved in the browser so it shows at once
 * even after the page is reloaded (for example when a mobile wallet app returns to the site).
 */

// Cache entries belong to one network and one market manager.
const SCOPE = `${NETWORK.name}:${assetOracleMarketManagerAddress.toLowerCase()}`;
const DAY = 24 * 60 * 60_000;

export const queryKeys = {
  markets: ["markets", SCOPE] as const,
  dashboardStats: ["dashboard-stats", SCOPE] as const,
  leaderboards: ["leaderboards", SCOPE] as const,
  account: (address: string) => ["account", SCOPE, address.toLowerCase()] as const,
  balances: (address: string) => ["balances", SCOPE, address.toLowerCase()] as const,
  myProposals: (address: string) => ["my-proposals", SCOPE, address.toLowerCase()] as const,
  referralStats: (address: string) => ["referral-stats", SCOPE, address.toLowerCase()] as const,
  walletRole: (address: string) => ["wallet-role", SCOPE, address.toLowerCase()] as const,
};

/** initialData options for a query whose last result was saved in the browser. */
function persistedStart<T>(storageKey: string, maxAgeMs: number, kind: "local" | "session" = "local") {
  return {
    initialData: () => readPersisted<T>(storageKey, maxAgeMs, kind)?.value,
    initialDataUpdatedAt: () => readPersisted<T>(storageKey, maxAgeMs, kind)?.savedAt,
  };
}

// ---------- Published markets ----------

/** Only markets whose publication is complete and on this network's manager are shown. */
export function toDisplayMarkets(markets: StoredMarketProposal[], chainId = CONFIGURED_CHAIN_ID, managerAddress: string = assetOracleMarketManagerAddress): DisplayMarket[] {
  return markets
    .filter((market) =>
      market.status === "APPROVED" &&
      typeof market.onchainMarketId === "string" &&
      /^[1-9][0-9]*$/.test(market.onchainMarketId) &&
      typeof market.onchainTxHash === "string" &&
      /^0x[0-9a-fA-F]{64}$/.test(market.onchainTxHash) &&
      typeof market.onchainManagerAddress === "string" &&
      isAddress(market.onchainManagerAddress) &&
      market.onchainManagerAddress.toLowerCase() === managerAddress.toLowerCase() &&
      market.onchainChainId === chainId)
    .map((market) => ({
      id: market.id,
      question: market.question,
      description: market.description,
      category: market.category,
      sport: market.sport,
      closesAt: market.closesAt,
      resolvesAt: market.resolvesAt,
      status: market.status,
      symbol: categorySymbol(market.category),
      label: categoryLabel(market.category),
      endDate: formatDate(market.resolvesAt),
      resolutionRule: market.resolutionRule,
      assetIdentity: market.assetIdentity ?? null,
      teamIdentity: market.teamIdentity ?? null,
      onchainMarketId: market.onchainMarketId ?? null,
      onchainTxHash: market.onchainTxHash ?? null,
      onchainManagerAddress: market.onchainManagerAddress ?? null,
      onchainChainId: market.onchainChainId ?? null,
      onchainLifecycleStatus: market.onchainLifecycleStatus ?? null,
      headlineAt: (market as { headlineAt?: string | null }).headlineAt ?? null,
    })) as DisplayMarket[];
}

function publishedMarketsOptions(chainId = CONFIGURED_CHAIN_ID, managerAddress: string = assetOracleMarketManagerAddress) {
  const scope = `${chainId}:${managerAddress.toLowerCase()}`;
  const storage = `markets:${scope}`;
  return queryOptions({
    queryKey: ["markets", scope] as const,
    queryFn: async () => {
      const result = await listPublishedMarkets(NETWORK.isTestnet ? undefined : chainId);
      const markets = toDisplayMarkets(result.markets ?? [], chainId, managerAddress);
      writePersisted(storage, markets);
      return markets;
    },
    ...persistedStart<DisplayMarket[]>(storage, DAY),
    staleTime: 30_000,
  });
}

export function usePublishedMarkets() {
  const walletChainId = useChainId();
  const mainnetContracts = useEvmChainContracts("USDT");
  const chainId = NETWORK.isTestnet ? NETWORK.chainId : walletChainId;
  const managerAddress = NETWORK.isTestnet
    ? assetOracleMarketManagerAddress
    : mainnetContracts.deployment?.marketManagerAddress;
  const ready = NETWORK.isTestnet || Boolean(
    mainnetContracts.isVerified && managerAddress && mainnetContracts.deployment?.chain.chainId === chainId
  );
  return useQuery({
    ...publishedMarketsOptions(chainId, managerAddress ?? "unconfigured"),
    enabled: ready,
    refetchInterval: 60_000,
  });
}

// ---------- Platform statistics (home page) ----------

export type DashboardStats = {
  totalUsers: number | null;
  tradingVolume24h: string | number | null;
  totalMarkets: number | null;
  totalSettled: number | null;
  totalTradingVolume: string | number | null;
};

function finiteOrNull(value: unknown): number | null {
  return value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : null;
}

export function useDashboardStats() {
  const walletChainId = useChainId();
  const mainnetContracts = useEvmChainContracts("USDT");
  const chainId = NETWORK.isTestnet ? NETWORK.chainId : walletChainId;
  const managerAddress = NETWORK.isTestnet
    ? assetOracleMarketManagerAddress
    : mainnetContracts.deployment?.marketManagerAddress;
  const ready = NETWORK.isTestnet || Boolean(
    mainnetContracts.isVerified && managerAddress && mainnetContracts.deployment?.chain.chainId === chainId
  );
  const scope = `${chainId}:${managerAddress?.toLowerCase() ?? "unconfigured"}`;
  const storage = `dashboard-stats:${scope}`;
  return useQuery({
    queryKey: ["dashboard-stats", scope] as const,
    enabled: ready,
    queryFn: async ({ signal }) => {
      const response = await fetch(`${API_BASE_URL}/api/stats/dashboard`, {
        signal,
        headers: NETWORK.isTestnet ? { Accept: "application/json" } : { Accept: "application/json", "X-Chain-ID": String(chainId) },
      });
      if (!response.ok) throw new Error("Dashboard statistics are unavailable.");
      const data = await response.json();
      const stats: DashboardStats = {
        totalUsers: finiteOrNull(data.totalUsers),
        tradingVolume24h: data.tradingVolume24h ?? null,
        totalMarkets: finiteOrNull(data.totalMarkets),
        totalSettled: finiteOrNull(data.totalSettled),
        totalTradingVolume: data.totalTradingVolume ?? null,
      };
      writePersisted(storage, stats);
      return stats;
    },
    ...persistedStart<DashboardStats>(storage, DAY),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

// ---------- Leaderboards ----------

type Leaderboards = {
  referral: Awaited<ReturnType<typeof getReferralLeaderboard>>["leaderboard"];
  points: Awaited<ReturnType<typeof getPointsLeaderboard>>["leaderboard"];
  season: Awaited<ReturnType<typeof getPointsLeaderboard>>["leaderboard"];
  total: Awaited<ReturnType<typeof getTotalLeaderboard>>["leaderboard"];
};

const LEADERBOARDS_STORAGE = `leaderboards:${SCOPE}`;

function leaderboardsOptions() {
  return queryOptions({
    queryKey: queryKeys.leaderboards,
    queryFn: async (): Promise<Leaderboards> => {
      const [referral, points, total, season] = await Promise.all([
        getReferralLeaderboard(), getPointsLeaderboard(), getTotalLeaderboard(), getPointsLeaderboard("current").catch(() => ({ leaderboard: [] })),
      ]);
      const boards = { referral: referral.leaderboard, points: points.leaderboard, total: total.leaderboard, season: season.leaderboard };
      writePersisted(LEADERBOARDS_STORAGE, boards);
      return boards;
    },
    ...persistedStart<Leaderboards>(LEADERBOARDS_STORAGE, DAY),
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useLeaderboards(enabled: boolean) {
  return useQuery({ ...leaderboardsOptions(), enabled, refetchInterval: enabled ? 30_000 : false });
}

// ---------- Wallet data ----------

/** True while this browser holds a wallet session for `address`; updates when one is created or cleared. */
export function useHasWalletSession(address: string | undefined): boolean {
  const version = useSyncExternalStore(subscribeWalletSession, getWalletSessionVersion, getWalletSessionVersion);
  return useMemo(() => Boolean(address && getWalletSession(address)), [address, version]);
}

function walletAccountOptions(address: string) {
  const key = address;
  const storage = `account:${SCOPE}:${key.toLowerCase()}`;
  return queryOptions({
    queryKey: queryKeys.account(key),
    queryFn: async () => {
      const data = await getWalletAccountData(key);
      writePersisted(storage, data, "session");
      return data;
    },
    ...persistedStart<Awaited<ReturnType<typeof getWalletAccountData>>>(storage, 30 * 60_000, "session"),
    // The backend reads every market for this endpoint and limits it per visitor, so do not over-ask.
    staleTime: 45_000,
  });
}

/** Positions, claims and history for one wallet. Shared by Portfolio, Claims and History. */
export function useWalletAccount(address: string | undefined, enabled: boolean) {
  return useQuery({ ...walletAccountOptions(address ?? ""), enabled: enabled && Boolean(address && isAddress(address)) });
}

export type TokenBalance = { balance: string | null; error: string };

const balanceClient = createPublicClient({ transport: http(NETWORK.rpcUrl, { timeout: 12_000, retryCount: 1 }) });

const erc20Abi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "string" }] },
] as const;

// Testnet accepts Asset Chain's test USDC and our own Asset Oracle Test USDC (tUSDC).
const ACCEPTED_FEE_SYMBOLS = NETWORK.isTestnet && !NETWORK.customChain ? ["usdc", "ausdc.e", "tusdc"] : [NETWORK.feeToken.symbol.toLowerCase()];

/** The wallet's fee-token and RWA (gas) balances, read from the chain and refreshed every 15 seconds. */
export function useTokenBalances(address: Address | undefined) {
  return useQuery({
    queryKey: queryKeys.balances(address ?? ""),
    queryFn: async (): Promise<{ fee: TokenBalance; rwa: TokenBalance }> => {
      const chainId = await balanceClient.getChainId();
      if (chainId !== NETWORK.chainId) throw new Error(`RPC returned chain ID ${chainId}; expected ${NETWORK.chainId}.`);
      const [fee, rwa] = await Promise.allSettled([
        Promise.all([
          balanceClient.readContract({ address: NETWORK.feeToken.address, abi: erc20Abi, functionName: "balanceOf", args: [address!] }),
          balanceClient.readContract({ address: NETWORK.feeToken.address, abi: erc20Abi, functionName: "decimals" }),
          balanceClient.readContract({ address: NETWORK.feeToken.address, abi: erc20Abi, functionName: "symbol" }),
        ]),
        balanceClient.getBalance({ address: address! }),
      ]);
      return {
        fee: fee.status === "fulfilled"
          ? ACCEPTED_FEE_SYMBOLS.includes(fee.value[2].trim().toLowerCase())
            ? { balance: formatUnits(fee.value[0], fee.value[1]), error: "" }
            : { balance: null, error: "Token check failed." }
          : { balance: null, error: "Balance unavailable." },
        rwa: rwa.status === "fulfilled"
          ? { balance: formatUnits(rwa.value, 18), error: "" }
          : { balance: null, error: `${NETWORK.nativeSymbol} balance unavailable.` },
      };
    },
    enabled: Boolean(address && isAddress(address)),
    staleTime: 10_000,
    refetchInterval: 15_000,
  });
}

/** The wallet's own proposals. Loads by itself once the wallet has a session (no extra signature). */
function myProposalsOptions(address: string) {
  return queryOptions({
    queryKey: queryKeys.myProposals(address),
    queryFn: async () => {
      const result = await getMyProposals(address);
      return (result.proposals ?? []).slice().sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    },
    staleTime: 30_000,
  });
}

export function useMyProposals(address: string | undefined) {
  const hasSession = useHasWalletSession(address);
  const query = useQuery({ ...myProposalsOptions(address ?? ""), enabled: Boolean(address) && hasSession });
  return { ...query, hasSession };
}

export function usePersonalReferralStats(address: string | undefined, enabled: boolean) {
  const hasSession = useHasWalletSession(address);
  return useQuery({
    queryKey: queryKeys.referralStats(address ?? ""),
    queryFn: () => getPersonalReferralStats(address!),
    enabled: enabled && Boolean(address) && hasSession,
    staleTime: 30_000,
  });
}

/** The wallet's role from the backend allow-list (no signature needed). */
export function usePublicWalletRole(address: string | undefined, enabled: boolean) {
  const storage = `wallet-role:${SCOPE}:${(address ?? "").toLowerCase()}`;
  return useQuery({
    queryKey: queryKeys.walletRole(address ?? ""),
    queryFn: async () => {
      const role = await getPublicWalletRole(address!);
      writePersisted(storage, role, "session");
      return role;
    },
    ...persistedStart<Awaited<ReturnType<typeof getPublicWalletRole>>>(storage, 6 * 60 * 60_000, "session"),
    enabled: enabled && Boolean(address && isAddress(address)),
    staleTime: 5 * 60_000,
    retry: 3,
  });
}

export type PrefetchablePage = "Home" | "Markets" | "Referrals" | "Claims" | "History" | "My Proposals" | string;

/**
 * Load the data a page needs before switching to it, so the next page opens already filled
 * (the way most polished sites behave). Resolves at once when the data is cached. Returns null
 * for pages that need nothing. Errors are swallowed: the page still opens and shows its own state.
 */
export function prefetchPageData(queryClient: QueryClient, page: PrefetchablePage, address: string | undefined): Promise<unknown> | null {
  const quiet = (promise: Promise<unknown>) => promise.catch(() => undefined);
  if ((page === "Home" || page === "Markets") && NETWORK.isTestnet) return quiet(queryClient.ensureQueryData(publishedMarketsOptions(NETWORK.chainId, assetOracleMarketManagerAddress)));
  if (page === "Referrals") return quiet(queryClient.ensureQueryData(leaderboardsOptions()));
  if ((page === "Claims" || page === "History") && address && isAddress(address)) {
    return quiet(queryClient.ensureQueryData(walletAccountOptions(address)));
  }
  if (page === "My Proposals" && address && getWalletSession(address)) {
    return quiet(queryClient.ensureQueryData(myProposalsOptions(address)));
  }
  return null;
}
