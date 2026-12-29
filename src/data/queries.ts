import { useMemo, useSyncExternalStore } from "react";
import { useEvmChainContracts } from "../config/useEvmChainContracts";
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { createPublicClient, formatUnits, http, isAddress, type Address } from "viem";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { useActiveChainProfile } from "../config/activeChain";
import { productionChainById } from "../config/productionChainRegistry";
import { getWalletChainId, signInChainIdFor } from "../config/walletChainStore";
import { CONFIGURED_CHAIN_ID, assetOracleMarketManagerAddress } from "../contracts/assetOracle";
import {
  getMarketOfTheDay,
  getMyProposals,
  getPersonalReferralStats,
  getPointsLeaderboard,
  getPublicWalletRole,
  getReferralLeaderboard,
  getRegionalReadings,
  getTotalLeaderboard,
  getWalletAccountData,
  getWalletProfile,
  getWalletSession,
  getWalletSessionVersion,
  listPublishedMarkets,
  subscribeWalletSession,
  type RegionalReading,
  type StoredMarketProposal,
  type WalletProfile,
} from "../markets/marketApi";
import { readMarketInfluence } from "../utils/marketInfluence";
import type { DisplayMarket } from "../pages/HomePage";
import { categoryLabel, categorySymbol, formatDate } from "../utils/format";
import { readPersisted, writePersisted } from "./persist";
import type { ActivityMap, MarketActivity } from "../utils/marketActivity";
import { shortTinyInText } from "../utils/tinyNumber";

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
  walletProfile: (address: string) => ["wallet-profile", SCOPE, address.toLowerCase()] as const,
  marketOfTheDay: ["market-of-the-day", SCOPE] as const,
  regionalReadings: (ids: string) => ["regional-readings", SCOPE, ids] as const,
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
export function toDisplayMarkets(markets: StoredMarketProposal[], chainId = CONFIGURED_CHAIN_ID, managerAddress = assetOracleMarketManagerAddress): DisplayMarket[] {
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
      // Tiny numbers in the question read in short notation (0.₈16065); the rules keep the full number.
      question: shortTinyInText(market.question),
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
      // Kept so Home can tell the platform's own markets from people's (owner, 22 Dec 2026: the automated Franklin
      // BENJI market showed under Community because this was dropped here).
      origin: market.origin ?? null,
      influence: readMarketInfluence(market.influence),
    })) as DisplayMarket[];
}

function publishedMarketsOptions(chainId = CONFIGURED_CHAIN_ID, managerAddress = assetOracleMarketManagerAddress) {
  const scope = `${chainId}:${managerAddress.toLowerCase()}`;
  const storageKey = `markets:${scope}`;
  return queryOptions({
    queryKey: [...queryKeys.markets, scope],
    queryFn: async () => {
      const result = await listPublishedMarkets(NETWORK.isTestnet ? undefined : chainId);
      const markets = toDisplayMarkets(result.markets ?? [], chainId, managerAddress);
      writePersisted(storageKey, markets);
      return markets;
    },
    ...persistedStart<DisplayMarket[]>(storageKey, DAY),
    staleTime: 30_000,
  });
}

/** Where the published lists come from: this network's chain and market manager, and whether they can load yet. */
function usePublishedMarketsSource() {
  const mainnet = useEvmChainContracts("USDT");
  const chainId = NETWORK.isTestnet ? CONFIGURED_CHAIN_ID : mainnet.chainId;
  const managerAddress = NETWORK.isTestnet ? assetOracleMarketManagerAddress : mainnet.deployment?.marketManagerAddress;
  const canLoad = NETWORK.isTestnet || Boolean(mainnet.isVerified && managerAddress);
  return { chainId, managerAddress: managerAddress ?? assetOracleMarketManagerAddress, canLoad };
}

export function usePublishedMarkets() {
  const { chainId, managerAddress, canLoad } = usePublishedMarketsSource();
  return useQuery({
    ...publishedMarketsOptions(chainId, managerAddress),
    enabled: canLoad,
    refetchInterval: canLoad ? 60_000 : false,
  });
}

/**
 * Every published market, finished ones of any age included (owner, 29 Dec 2026). The usual list leaves out
 * settled, refunded and cancelled markets a week after they close; this one is loaded only when it is needed, for
 * the admin page or a link to an older market, and is not saved in the browser because of its size.
 */
export function useAllPublishedMarkets(enabled = true) {
  const { chainId, managerAddress, canLoad } = usePublishedMarketsSource();
  const scope = `${chainId}:${managerAddress.toLowerCase()}`;
  return useQuery({
    queryKey: [...queryKeys.markets, scope, "with-finished"],
    queryFn: async () => {
      const result = await listPublishedMarkets(NETWORK.isTestnet ? undefined : chainId, { includeFinished: true });
      return toDisplayMarkets(result.markets ?? [], chainId, managerAddress);
    },
    enabled: enabled && canLoad,
    staleTime: 5 * 60_000,
  });
}

// ---------- Market of the day ----------

const MOTD_STORAGE = `market-of-the-day:${SCOPE}`;
type MarketOfTheDay = Awaited<ReturnType<typeof getMarketOfTheDay>>["market"];

/**
 * Today's headline market. It used to be fetched afresh each time the Markets page opened, so its card always came
 * in late (owner's report, 12 Dec 2026). Now it is cached and saved in the browser, so it shows at once and refreshes
 * quietly.
 */
export function marketOfTheDayOptions() {
  return queryOptions({
    queryKey: queryKeys.marketOfTheDay,
    queryFn: async (): Promise<MarketOfTheDay> => {
      const result = await getMarketOfTheDay();
      writePersisted(MOTD_STORAGE, result.market);
      return result.market;
    },
    ...persistedStart<MarketOfTheDay>(MOTD_STORAGE, 12 * 60 * 60_000),
    staleTime: 5 * 60_000,
  });
}

export function useMarketOfTheDay() {
  return useQuery(marketOfTheDayOptions());
}

// ---------- Regional readings ----------

/** The latest reading for each Regional card on screen, cached like the rest so the cards are filled at once. */
export function useRegionalReadings(ids: string) {
  const storageKey = `regional-readings:${SCOPE}:${ids}`;
  return useQuery({
    queryKey: queryKeys.regionalReadings(ids),
    queryFn: async () => {
      const result = await getRegionalReadings(ids.split(","));
      writePersisted(storageKey, result.readings);
      return result.readings;
    },
    ...persistedStart<Record<string, RegionalReading>>(storageKey, DAY),
    enabled: Boolean(ids),
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  });
}

// ---------- Market activity (most active first) ----------

/**
 * Owner's request (11 Dec 2026): stakes, stakes in the last 24 hours and comments per on-chain market id, for the
 * wallet's chain, so the most active markets are listed first. Lists still work (people and pool only) without it.
 */
export function useMarketActivity() {
  const mainnet = useEvmChainContracts("USDT");
  const chainId = NETWORK.isTestnet ? CONFIGURED_CHAIN_ID : mainnet.chainId;
  const canLoad = Boolean(API_BASE_URL) && (NETWORK.isTestnet || mainnet.isVerified);
  return useQuery({
    queryKey: ["market-activity", chainId],
    enabled: canLoad,
    queryFn: async ({ signal }): Promise<ActivityMap> => {
      const response = await fetch(`${API_BASE_URL}/api/markets/public/activity${NETWORK.isTestnet ? "" : `?chainId=${chainId}`}`, { signal, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Market activity is unavailable.");
      const data = await response.json().catch(() => null) as { markets?: unknown } | null;
      const markets = data?.markets && typeof data.markets === "object" ? data.markets as Record<string, Partial<MarketActivity>> : {};
      const out: Record<string, MarketActivity> = {};
      for (const [id, item] of Object.entries(markets)) {
        if (!/^[1-9][0-9]*$/.test(id) || !item) continue;
        out[id] = {
          stakes: Number(item.stakes) || 0,
          stakes24h: Number(item.stakes24h) || 0,
          lastStakeAt: typeof item.lastStakeAt === "string" ? item.lastStakeAt : null,
          comments: Number(item.comments) || 0,
        };
      }
      return out;
    },
    staleTime: 60_000,
    refetchInterval: canLoad ? 120_000 : false,
    retry: 1,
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
  const mainnet = useEvmChainContracts("USDT");
  const chainId = NETWORK.isTestnet ? CONFIGURED_CHAIN_ID : mainnet.chainId;
  const scope = NETWORK.isTestnet ? SCOPE : `${chainId}:${mainnet.deployment?.marketManagerAddress.toLowerCase() ?? "unconfigured"}`;
  const storageKey = `dashboard-stats:${scope}`;
  const canLoad = NETWORK.isTestnet || mainnet.isVerified;
  return useQuery({
    queryKey: [...queryKeys.dashboardStats, scope],
    enabled: canLoad,
    queryFn: async ({ signal }) => {
      // ?chainId= picks the chain on the server (the header alone was not read), so each chain gets its own numbers.
      const response = await fetch(`${API_BASE_URL}/api/stats/dashboard${NETWORK.isTestnet ? "" : `?chainId=${chainId}`}`, { signal, headers: NETWORK.isTestnet ? { Accept: "application/json" } : { Accept: "application/json", "X-Chain-ID": String(chainId) } });
      if (!response.ok) throw new Error("Dashboard statistics are unavailable.");
      const data = await response.json();
      const stats: DashboardStats = {
        totalUsers: finiteOrNull(data.totalUsers),
        tradingVolume24h: data.tradingVolume24h ?? null,
        totalMarkets: finiteOrNull(data.totalMarkets),
        totalSettled: finiteOrNull(data.totalSettled),
        totalTradingVolume: data.totalTradingVolume ?? null,
      };
      writePersisted(storageKey, stats);
      return stats;
    },
    ...persistedStart<DashboardStats>(storageKey, DAY),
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

/** Mainnet: positions on one chain (the wallet's). Testnet: undefined, the build's one chain. */
function walletAccountOptions(address: string, chainId?: number) {
  const key = address;
  const storage = `account:${SCOPE}:${chainId ?? "default"}:${key.toLowerCase()}`;
  return queryOptions({
    queryKey: [...queryKeys.account(key), chainId ?? "default"],
    queryFn: async () => {
      const data = await getWalletAccountData(key, chainId);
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
  const chainId = useActiveChainProfile().chainId;
  return useQuery({ ...walletAccountOptions(address ?? "", NETWORK.isTestnet ? undefined : chainId), enabled: enabled && Boolean(address && isAddress(address)) });
}

export type TokenBalance = { balance: string | null; error: string };

// One read-only client per chain, so balances on BNB Smart Chain and Base come from that chain's own RPC.
const balanceClients = new Map<string, ReturnType<typeof createPublicClient>>();
function balanceClientFor(rpcUrl: string) {
  let client = balanceClients.get(rpcUrl);
  if (!client) {
    client = createPublicClient({ transport: http(rpcUrl, { timeout: 12_000, retryCount: 1 }) });
    balanceClients.set(rpcUrl, client);
  }
  return client;
}

const erc20Abi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "string" }] },
] as const;

// Testnet accepts Asset Chain's test USDC and our own Asset Oracle Test USDC (tUSDC).
const TESTNET_FEE_SYMBOLS = ["usdc", "ausdc.e", "tusdc"];

/**
 * The wallet's fee-token (USDT) and gas-token balances, read from the chain the site is running on and refreshed
 * every 15 seconds. On mainnet that is the wallet's chain: Asset Chain (RWA), BNB Smart Chain (BNB) or Base (ETH).
 */
export function useTokenBalances(address: Address | undefined) {
  const profile = useActiveChainProfile();
  const acceptedFeeSymbols = NETWORK.isTestnet && !NETWORK.customChain ? TESTNET_FEE_SYMBOLS : [profile.feeToken.symbol.toLowerCase()];
  return useQuery({
    queryKey: [...queryKeys.balances(address ?? ""), profile.chainId],
    queryFn: async (): Promise<{ fee: TokenBalance; rwa: TokenBalance }> => {
      const balanceClient = balanceClientFor(profile.rpcUrl);
      const chainId = await balanceClient.getChainId();
      if (chainId !== profile.chainId) throw new Error(`RPC returned chain ID ${chainId}; expected ${profile.chainId}.`);
      const [fee, rwa] = await Promise.allSettled([
        Promise.all([
          balanceClient.readContract({ address: profile.feeToken.address, abi: erc20Abi, functionName: "balanceOf", args: [address!] }),
          balanceClient.readContract({ address: profile.feeToken.address, abi: erc20Abi, functionName: "decimals" }),
          balanceClient.readContract({ address: profile.feeToken.address, abi: erc20Abi, functionName: "symbol" }),
        ]),
        balanceClient.getBalance({ address: address! }),
      ]);
      return {
        fee: fee.status === "fulfilled"
          ? acceptedFeeSymbols.includes(fee.value[2].trim().toLowerCase())
            ? { balance: formatUnits(fee.value[0], fee.value[1]), error: "" }
            : { balance: null, error: "Token check failed." }
          : { balance: null, error: "Balance unavailable." },
        rwa: rwa.status === "fulfilled"
          ? { balance: formatUnits(rwa.value, 18), error: "" }
          : { balance: null, error: `${profile.nativeSymbol} balance unavailable.` },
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

/**
 * The wallet's username and referral code (public, no signature). needsSetup sends a newly connected wallet to the
 * setup page; once saved, the answer is kept in the browser so later visits go straight in.
 */
export function useWalletProfile(address: string | undefined) {
  const storage = `wallet-profile:${SCOPE}:${(address ?? "").toLowerCase()}`;
  return useQuery({
    queryKey: queryKeys.walletProfile(address ?? ""),
    queryFn: async () => {
      const profile = await getWalletProfile(address!);
      if (!profile.needsSetup) writePersisted(storage, profile);
      return profile;
    },
    enabled: Boolean(address),
    staleTime: 5 * 60_000,
    retry: 2,
    ...persistedStart<WalletProfile>(storage, 30 * 86_400_000),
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
  // Mainnet: the chain the wallet is on, so the next page opens with that chain's markets and positions.
  const chain = NETWORK.isTestnet ? undefined : productionChainById(signInChainIdFor(getWalletChainId()));
  if (page === "Home" || page === "Markets" || page === "Discover" || page === "Search") {
    void quiet(queryClient.ensureQueryData(marketOfTheDayOptions()));
    return quiet(queryClient.ensureQueryData(chain ? publishedMarketsOptions(chain.chainId, chain.contracts.marketManager) : publishedMarketsOptions()));
  }
  if (page === "Referrals") return quiet(queryClient.ensureQueryData(leaderboardsOptions()));
  if ((page === "Claims" || page === "History") && address && isAddress(address)) {
    return quiet(queryClient.ensureQueryData(walletAccountOptions(address, chain?.chainId)));
  }
  if (page === "My Proposals" && address && getWalletSession(address)) {
    return quiet(queryClient.ensureQueryData(myProposalsOptions(address)));
  }
  return null;
}
