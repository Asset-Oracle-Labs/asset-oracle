import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { runWithTransition } from "./ui/transition";
import { lifecycleStatusFromName, splitChainReads } from "./utils/lifecycleReads";
import { forgetCard, pinRememberedCard, rememberCard, restoreRows, spotFor } from "./ui/returnToCard";
import { isServerWaking } from "./markets/marketApi";
import TelegramAlertsCard from "./components/TelegramAlertsCard";
import RoleGuidePage, { type GuideKind } from "./pages/RoleGuidePage";
import {
  BriefcaseBusiness,
  Compass,
  FileText,
  House,
  ShieldCheck,
  Trophy,
  CircleHelp,
  LifeBuoy,
  BookOpen,
  X,
  Settings as SettingsIcon,
  Medal,
} from "lucide-react";
import { useAccount, useReadContracts, useSignMessage } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { MARKET_STATUS, assetOracleMarketManagerAbi, assetOracleMarketManagerAddress } from "./contracts/assetOracle";
import { NETWORK } from "./config/network";
import { API_BASE_URL } from "./config/env";
import { PAGE_META } from "./config/seo";
import {
  CONFIGURED_CHAIN_ID,
} from "./contracts/assetOracle";

import Header from "./components/Header";
import Footer from "./components/Footer";
import BottomBar from "./components/BottomBar";
import FundSheet from "./components/FundSheet";
import {
  type NavItem,
  type Page,
} from "./components/Nav";
import MarketDetailPage from "./components/MarketDetailPage";
import Portfolio from "./components/Portfolio";
import PortfolioTabs from "./components/PortfolioTabs";
import ConnectWalletSheet, { OPEN_IN_WALLET_EVENT } from "./components/ConnectWalletSheet";
import { getAccount, reconnect } from "wagmi/actions";
import { wagmiConfig } from "./walletConnect";
import HomePage, {
  type DisplayMarket,
} from "./pages/HomePage";
import DiscoverPage from "./pages/DiscoverPage";
import SearchPage from "./pages/SearchPage";
// Range sets keep their own cards (Home > Crypto > Range, and Economics > FX rate for exchange rates), so other lists leave them out.
import { isRangeMarket } from "./utils/outcomeGroups";
import { goBackInApp, pushedState, replacedState } from "./utils/inAppHistory";
import { oneOpenAssetClaw } from "./utils/assetClawTurn";
import { readAgentProposal } from "./utils/agentLink";
import MyProposalsPage from "./pages/MyProposalsPage";
import ReferralsPage from "./pages/ReferralsPage";
import AmbassadorPage from "./pages/AmbassadorPage";
import AccountPage from "./pages/AccountPage";
import { MyParlays, ParlaySlipBar } from "./components/ParlayPanel";
import ContactPage from "./pages/ContactPage";
import FaqPage from "./pages/FaqPage";
import StatusPage from "./pages/StatusPage";
import TreasuryPage from "./pages/TreasuryPage";
import TrackRecordPanel from "./components/TrackRecordPanel";
import StatsPage from "./pages/StatsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import WrongNetworkBanner from "./components/WrongNetworkBanner";
import ChainComingSoon from "./components/ChainComingSoon";
import { releasedChainNames } from "./config/chainRelease";
import { unreleasedChainFor } from "./config/chainGate";
import AgentChainBanner from "./components/AgentChainBanner";
import ExtensionBrowserTip from "./components/ExtensionBrowserTip";
import { useWalletStatus } from "./hooks/useWalletStatus";
import { useValidatorAccess, useVerifyValidatorCheck } from "./hooks/useValidatorAccess";
import { useQueryClient } from "@tanstack/react-query";
import {
  ensureWalletSession,
  revokeStoredWalletSessionForAccountChange,
  createReferralCode,
  attributeReferral,
  changeWalletUsername,
  type StoredMarketProposal,
  type WalletProfile,
  type WalletRole,
} from "./markets/marketApi";
import {
  prefetchPageData,
  queryKeys,
  useLeaderboards,
  useMyProposals,
  usePersonalReferralStats,
  usePublicWalletRole,
  useWalletProfile,
  useMarketActivity,
  useAllPublishedMarkets,
  usePublishedMarkets,
  useWalletAccount,
} from "./data/queries";
import { sortByActivity } from "./utils/marketActivity";
import { useActiveFeeDecimals } from "./config/activeChain";
import { bigintReplacer, bigintReviver } from "./data/persist";
import { formatDate } from "./utils/format";
import { legacyMarketsRedirect, withQuery } from "./utils/legacyMarketsRoutes";
import { friendlyError } from "./utils/friendlyError";
import RiskNotice from "./components/RiskNotice";
import ProfileSetupPage from "./components/ProfileSetupPage";
import SettingsPage from "./pages/SettingsPage";
import { useSettings } from "./settings/SettingsContext";
import FirstPredictionGuide from "./components/FirstPredictionGuide";
import { siteBlockedHere } from "./markets/marketApi";
import { isViewOnlyWalletRole, workspaceExtraPages } from "./utils/viewOnlyWallet";
import { ViewOnlyWalletContext } from "./ui/viewOnlyWallet";
import "./style.css";
import "./components/Footer.css";

const PENDING_REFERRAL_KEY = "asset-oracle:pending-referral-code";
/** Pages every wallet can open, team wallets included: legal, contact and developer docs. */
const WORKSPACE_OPEN_PAGES = new Set<Page>(["Settings", "Terms of Service", "Developers", "Agents", "Privacy", "Contact", "FAQ", "Status", "Treasury", "Track Record", "Stats", "Match Cards"]);

/**
 * Heavy screens most visitors never open load on demand, so the first visit downloads less.
 * They are fetched quietly in the background once the page is idle, so opening one is still
 * instant. After a new release an old chunk may be gone: then the page reloads once.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyScreen<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  const retry = () => load().catch((error: unknown) => {
    const key = "asset-oracle:chunk-reload";
    try {
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, "1");
        window.location.reload();
      }
    } catch { /* storage unavailable */ }
    throw error;
  });
  const Component = lazy(retry);
  return Object.assign(Component, { preload: retry });
}

const MarketVerificationPage = lazyScreen(() => import("./components/MarketVerificationPage"));
const MarketProposalForm = lazyScreen(() => import("./components/MarketProposalForm").then((module) => ({ default: module.MarketProposalForm })));
const AdminDashboard = lazyScreen(() => import("./components/AdminDashboard"));
const PartnerQuestionsPanel = lazyScreen(() => import("./components/PartnerQuestionsPanel"));
const ValidatorDashboard = lazyScreen(() => import("./components/ValidatorDashboard"));
const TermsOfServicePage = lazyScreen(() => import("./pages/TermsOfServicePage"));
const DevelopersPage = lazyScreen(() => import("./pages/DevelopersPage"));
const AgentsPage = lazyScreen(() => import("./pages/AgentsPage"));
const PrivacyPage = lazyScreen(() => import("./pages/PrivacyPage"));
const SupportAdminPage = lazyScreen(() => import("./pages/SupportAdminPage"));
const MatchCardsPage = lazyScreen(() => import("./pages/MatchCardsPage"));
const LAZY_SCREENS = [MarketVerificationPage, MarketProposalForm, AdminDashboard, ValidatorDashboard, TermsOfServicePage, DevelopersPage, PrivacyPage];

if (typeof window !== "undefined") {
  const warm = () => LAZY_SCREENS.forEach((screen) => { void screen.preload().catch(() => undefined); });
  const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  window.addEventListener("load", () => (idle ? idle(warm, { timeout: 4000 }) : window.setTimeout(warm, 2500)), { once: true });
}

/**
 * Public frontend allowlist used only to show or hide admin navigation.
 * Backend authorization remains mandatory for every admin operation.
 *
 * Configure VITE_ADMIN_WALLET_ADDRESSES as a comma-separated list of
 * designated public wallet addresses in the frontend deployment settings.
 */
const ADMIN_WALLET_ADDRESSES = (
  import.meta.env.VITE_ADMIN_WALLET_ADDRESSES ?? ""
)
  .split(",")
  .map((value: string) => value.trim().toLowerCase())
  .filter(Boolean);

function useIsAdmin(address: string | undefined): boolean {
  if (!address) return false;
  return ADMIN_WALLET_ADDRESSES.includes(address.toLowerCase());
}

function pathForPage(page: Page, marketId?: string): string {
  if (marketId) {
    return `/markets/${encodeURIComponent(marketId)}`;
  }

  const paths: Record<Page, string> = {
    Home: "/",
    Markets: "/markets",
    Discover: "/discover",
    Search: "/search",
    "My Proposals": "/my-proposals",
    Portfolio: "/portfolio",
    Claims: "/claims",
    History: "/history",
    Referrals: "/referrals",
    Leaderboard: "/leaderboard",
    Ambassador: "/ambassador",
    Admin: "/admin",
    "Market Creators": "/market-creators",
    "Support Admin": "/support-admin",
    Validators: "/validators",
    Verify: "/verify-validators",
    Guide: "/guide",
    Settings: "/settings",
    "Terms of Service": "/terms",
    Developers: "/developers",
    Agents: "/agents",
    Privacy: "/privacy",
    Contact: "/contact",
    FAQ: "/faq",
    Status: "/status",
    Treasury: "/treasury",
    "Track Record": "/track-record",
    Stats: "/stats",
    "Match Cards": "/match-cards",
    "Not Found": "/",
  };

  return paths[page];
}

/**
 * A market's public address uses its on-chain market number (/markets/12), which is what people
 * see everywhere else. Older links with the internal id (a long UUID) still open the same market.
 */
function marketRouteKey(market: { id: string; onchainMarketId?: string | null }): string {
  return market.onchainMarketId && /^[1-9][0-9]*$/.test(market.onchainMarketId) ? market.onchainMarketId : market.id;
}

function findMarketByRouteKey<T extends { id: string; onchainMarketId?: string | null }>(markets: T[], key: string | null): T | undefined {
  if (!key) return undefined;
  return markets.find((market) => market.onchainMarketId === key) ?? markets.find((market) => market.id === key);
}

/** True while navigatePath itself fires popstate, so that change is not animated twice. */
let inAppNavigation = false;

function navigatePath(path: string, options: { replace?: boolean; transition?: boolean; scrollTop?: boolean } = {}): void {
  const changingPage = window.location.pathname !== path;
  if (changingPage) {
    window.dispatchEvent(new Event("asset-oracle:navigation-start"));
  }
  rememberScrollPosition();
  const go = () => {
    // Each in-app page carries how many of ours sit behind it, so a Back button can step back (see utils/inAppHistory).
    if (options.replace) window.history.replaceState(replacedState(window.history.state), "", path);
    else window.history.pushState(pushedState(window.history.state), "", path);
    inAppNavigation = true;
    try { window.dispatchEvent(new PopStateEvent("popstate")); } finally { inAppNavigation = false; }
    // The new page starts at its top straight away ("instant": the page's smooth scrolling is for in-page links only).
    if (options.scrollTop) window.scrollTo({ top: 0, behavior: "instant" });
  };
  // The same smooth change everywhere (see ui/transition).
  if (changingPage && options.transition !== false) runWithTransition(go);
  else go();
}

function decodeRoutePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // Keep malformed URL encoding from crashing route parsing.
    return value;
  }
}

function parseRoutePath(pathname: string): {
  page: Page;
  marketId: string | null;
  verificationMarketId: string | null;
} {
  // Old addresses of the removed Markets page open where that part of the page lives now (see legacyMarketsRoutes).
  const moved = legacyMarketsRedirect(pathname || "/");
  const raw = moved ? moved.split("?")[0] || "/" : pathname || "/";
  const parts = raw.split("/").filter(Boolean);

  if (parts[0] === "verify" && parts[1]) {
    return {
      page: "Markets",
      marketId: null,
      verificationMarketId: decodeRoutePath(parts.slice(1).join("/")),
    };
  }

  // A market's own page: /markets/12. (/markets on its own, and the old Markets sections, were moved above.)
  if (parts[0] === "markets" && parts[1]) {
    return {
      page: "Markets",
      marketId: decodeRoutePath(parts.slice(1).join("/")),
      verificationMarketId: null,
    };
  }

  const routes: Record<string, Page> = {
    "": "Home",
    discover: "Discover",
    search: "Search",
    "my-proposals": "My Proposals",
    portfolio: "Portfolio",
    claims: "Claims",
    history: "History",
    referrals: "Referrals",
    leaderboard: "Leaderboard",
    ambassador: "Ambassador",
    admin: "Admin",
    "market-creators": "Market Creators",
    "support-admin": "Support Admin",
    // Old address of this page, kept so saved links still work.
    "regional-creator": "Support Admin",
    validators: "Validators",
    "verify-validators": "Verify",
    guide: "Guide",
    settings: "Settings",
    terms: "Terms of Service",
    developers: "Developers",
    agents: "Agents",
    privacy: "Privacy",
    contact: "Contact",
    faq: "FAQ",
    status: "Status",
    treasury: "Treasury",
    "track-record": "Track Record",
    stats: "Stats",
    "match-cards": "Match Cards",
  };

  return {
    // An unknown address shows "Page not found" (and is kept out of search results) instead of the home page.
    page: routes[parts[0] ?? ""] ?? "Not Found",
    marketId: null,
    verificationMarketId: null,
  };
}

const EMPTY_MARKETS: DisplayMarket[] = [];

type MarketLifecycle = { status: number; closeTime: number; creator: string; outcome: number; resolvedAt: number; evidenceHash: string; evidenceSource: string; totalYes: bigint; totalNo: bigint; totalStaked: bigint; participantCount: number | null };

// The last confirmed on-chain status of each market, saved so lists show correct badges at once
// on the next visit instead of waiting for every chain read again.
const LIFECYCLE_STORAGE_KEY = `asset-oracle:lifecycle:v1:${NETWORK.name}:${assetOracleMarketManagerAddress.toLowerCase()}`;

function readLifecycleSnapshot(): Record<string, MarketLifecycle> {
  try {
    const raw = window.localStorage.getItem(LIFECYCLE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw, bigintReviver) as { savedAt?: number; value?: Record<string, MarketLifecycle> };
    if (!parsed?.value || typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > 24 * 60 * 60_000) return {};
    return parsed.value;
  } catch {
    return {};
  }
}

function writeLifecycleSnapshot(value: Record<string, MarketLifecycle>): void {
  try {
    window.localStorage.setItem(LIFECYCLE_STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), value }, bigintReplacer));
  } catch {
    // Storage unavailable: the live reads still work.
  }
}

/** Remember how far down the current page the user scrolled, so Back returns them to the same place. */
function rememberScrollPosition(): void {
  try {
    window.history.replaceState({ ...(window.history.state ?? {}), scrollY: window.scrollY }, "");
  } catch {
    // Some in-app browsers restrict history state; scrolling simply starts at the top.
  }
}

/** Placeholder shown while a role-gated page confirms the wallet's access. */
function RoleCheckSkeleton() {
  return (
    <section className="page-section" aria-busy="true">
      <div className="skeleton-stack" role="status" aria-label="Checking access">
        <span className="skeleton skeleton-line skeleton-w40" />
        <span className="skeleton skeleton-line skeleton-w70" />
        <span className="skeleton skeleton-card" />
        <span className="skeleton skeleton-card" />
      </div>
    </section>
  );
}

function getInitialRoute() {
  const routePath = window.location.hash.startsWith("#/")
    ? window.location.hash.slice(1)
    : window.location.pathname;
  return parseRoutePath(routePath || "/");
}

export default function App() {
  // Re-renders the app when display settings change (language, currency, odds, times).
  const { enabled: settingsEnabled } = useSettings();
  const initialRoute = getInitialRoute();
  const [page, setPage] = useState<Page>(initialRoute.page);
  const [navigationLoading, setNavigationLoading] = useState(false);
  // After loading finishes the bar completes and fades, rather than vanishing mid-way.
  const [navigationDone, setNavigationDone] = useState(false);
  const wasNavigatingRef = useRef(false);
  useEffect(() => {
    if (navigationLoading) {
      wasNavigatingRef.current = true;
      setNavigationDone(false);
      return;
    }
    if (!wasNavigatingRef.current) return;
    wasNavigatingRef.current = false;
    setNavigationDone(true);
    const timer = window.setTimeout(() => setNavigationDone(false), 520);
    return () => window.clearTimeout(timer);
  }, [navigationLoading]);
  const [selectedMarketId, setSelectedMarketId] = useState<string | null>(
    initialRoute.marketId,
  );
  const [verificationMarketId, setVerificationMarketId] = useState<string | null>(initialRoute.verificationMarketId);
  const [helpOpen, setHelpOpen] = useState(false);
  // A proposal an AI assistant prepared (/my-proposals/propose?question=...&via=agent) opens the form filled in.
  const [agentProposalDraft, setAgentProposalDraft] = useState(() =>
    /^\/my-proposals\/propose\/?$/.test(window.location.pathname) ? readAgentProposal(window.location.search) : null);
  const [proposalFormOpen, setProposalFormOpen] = useState(() => agentProposalDraft !== null);
  const [proposalBeingEdited, setProposalBeingEdited] = useState<StoredMarketProposal | null>(null);
  const [proposalMessage, setProposalMessage] = useState("");
  const [referralMessage, setReferralMessage] = useState("");
  const [referralLink, setReferralLink] = useState("");
  // A referral code from an invite link is kept until it is registered, so it survives moving
  // around the site (for example to get test tokens) before the wallet is connected.
  const [pendingReferralCode, setPendingReferralCode] = useState(() => {
    const fromLink = new URLSearchParams(window.location.search).get("ref")?.trim() ?? "";
    try {
      if (/^[A-Za-z0-9_-]{4,64}$/.test(fromLink)) window.localStorage.setItem(PENDING_REFERRAL_KEY, fromLink);
      return window.localStorage.getItem(PENDING_REFERRAL_KEY) ?? "";
    } catch { return /^[A-Za-z0-9_-]{4,64}$/.test(fromLink) ? fromLink : ""; }
  });
  const [referralActionLoading, setReferralActionLoading] = useState(false);
  // The originating route for market detail and verification views. Direct links fall back to Discover.
  const returnHashRef = useRef<string | null>(null);

  const queryClient = useQueryClient();
  // Countries the site is not offered in (set by the owner on the backend). Unknown or unreachable means offered.
  const [siteBlocked, setSiteBlocked] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void siteBlockedHere().then((blocked) => { if (!cancelled) setSiteBlocked(blocked); });
    return () => { cancelled = true; };
  }, []);
  // Markets come from the shared cache: shown at once when known, refreshed quietly in the background.
  const marketsQuery = usePublishedMarkets();
  const recentMarkets = marketsQuery.data ?? EMPTY_MARKETS;
  // The list leaves out finished markets a week after they close (owner, 29 Dec 2026). A link to one of those, its
  // market page or its verification page, loads the whole list once and adds that market back.
  const linkedRoute = parseRoutePath(window.location.pathname);
  const linkedKey = linkedRoute.marketId ?? linkedRoute.verificationMarketId ?? null;
  const linkedMissing = Boolean(linkedKey) && marketsQuery.data !== undefined && !findMarketByRouteKey(recentMarkets, linkedKey);
  const allMarketsQuery = useAllPublishedMarkets(linkedMissing);
  const olderLinkedMarket = linkedMissing && allMarketsQuery.data ? findMarketByRouteKey(allMarketsQuery.data, linkedKey) ?? null : null;
  const publishedMarkets = useMemo(
    () => (olderLinkedMarket ? [...recentMarkets, olderLinkedMarket] : recentMarkets),
    [recentMarkets, olderLinkedMarket],
  );
  const marketActivity = useMarketActivity();
  const feeDecimals = useActiveFeeDecimals();
  const marketsLoading = (marketsQuery.data === undefined && !marketsQuery.isError)
    || (linkedMissing && allMarketsQuery.data === undefined && !allMarketsQuery.isError);
  const marketsError = marketsQuery.data === undefined && marketsQuery.isError
    ? friendlyError(marketsQuery.error, "Markets unavailable.")
    : "";

  // Read each published market's canonical status from its verified manager.
  // These reads are public and refresh automatically, independent of wallet connection.
  const onchainPublishedMarkets = publishedMarkets.filter(
    (market) =>
      market.onchainMarketId &&
      market.onchainManagerAddress &&
      market.onchainChainId === CONFIGURED_CHAIN_ID,
  );
  const [lifecycleSnapshot] = useState(readLifecycleSnapshot);
  // The last confirmed chain status of each market: the saved one from an earlier visit, then each read of this visit.
  const confirmedLifecycleRef = useRef<Record<string, MarketLifecycle>>(lifecycleSnapshot);
  // Only markets that can still change are read first (and every 30 seconds); final markets this browser has never
  // seen are read once, afterwards. Reading all of them first left phones on grey cards (29 Dec 2026).
  const { changing: changingChainMarkets, finalUnread: finalChainMarkets } = splitChainReads(
    onchainPublishedMarkets, (id) => confirmedLifecycleRef.current[id]?.status,
  );
  const statusCall = (market: DisplayMarket) => ({
    address: market.onchainManagerAddress as `0x${string}`,
    abi: assetOracleMarketManagerAbi,
    functionName: "getMarket" as const,
    args: [BigInt(market.onchainMarketId!)] as const,
  });
  const participantCall = (market: DisplayMarket) => ({
    address: market.onchainManagerAddress as `0x${string}`,
    abi: assetOracleMarketManagerAbi,
    functionName: "participantCountByMarket" as const,
    args: [BigInt(market.onchainMarketId!)] as const,
  });
  const marketStatusReads = useReadContracts({
    contracts: changingChainMarkets.map(statusCall),
    query: {
      enabled: changingChainMarkets.length > 0,
      refetchInterval: 30_000,
    },
  });
  const marketParticipantReads = useReadContracts({
    contracts: changingChainMarkets.map(participantCall),
    query: {
      enabled: changingChainMarkets.length > 0,
      refetchInterval: 30_000,
    },
  });
  const changingReadsDone = changingChainMarkets.length === 0 || marketStatusReads.isSuccess || marketStatusReads.isError;
  const finalStatusReads = useReadContracts({
    contracts: finalChainMarkets.map(statusCall),
    query: { enabled: changingReadsDone && finalChainMarkets.length > 0, staleTime: Infinity },
  });
  const finalReadsDone = !changingReadsDone ? false : finalChainMarkets.length === 0 || finalStatusReads.isSuccess || finalStatusReads.isError;
  const finalParticipantReads = useReadContracts({
    contracts: finalChainMarkets.map(participantCall),
    query: { enabled: changingReadsDone && finalChainMarkets.length > 0, staleTime: Infinity },
  });
  const [myProposalsSigning, setMyProposalsSigning] = useState(false);
  const [myProposalsSignError, setMyProposalsSignError] = useState("");
  const {
    address,
    wallet,
    networkState,
    walletReconnecting,
    walletBusy,
    walletMessage,
    handleOpenAccount,
    handleSwitchNetwork,
    handleDisconnectWallet,
  } = useWalletStatus();

  const { signMessageAsync } = useSignMessage();
  // One stable function for every child. An inline arrow is a new function on each render, and
  // panels that list it as an effect dependency (referral review, provider evidence) were
  // re-fetching their whole list every time the app re-rendered.
  const signMessageAsyncRef = useRef(signMessageAsync);
  signMessageAsyncRef.current = signMessageAsync;
  const signWalletMessage = useCallback((message: string) => signMessageAsyncRef.current({ message }), []);
  const { openConnectModal } = useConnectModal();
  const isEnvAdmin = useIsAdmin(address);

  const roleQuery = usePublicWalletRole(address, networkState === "correct");
  const walletRole = roleQuery.data ?? null;
  const roleError = roleQuery.isError && !roleQuery.data
    ? (isServerWaking(roleQuery.error) ? "The server did not answer in time. Retry in a moment." : "Wallet role could not be checked. Refresh to try again.")
    : "";
  // The owner sees Admin when either the deployment allow-list or the backend names this wallet.
  const isAdmin = isEnvAdmin || walletRole?.isOwner === true;
  // BNB Smart Chain and Base stay "coming soon" on mainnet until the owner releases each one (config/chainRelease.ts).
  // The owner and admins still get the full site there, to set up and check a chain before it is released.
  const { chainId: accountChainId, isConnected: accountConnected } = useAccount();
  const comingSoonChain = accountConnected && !isAdmin ? unreleasedChainFor(accountChainId) : null;
  const validatorAccess = useValidatorAccess(address, networkState === "correct");
  const canAccessValidatorDashboard = validatorAccess.status === "allowed";
  // Asset Oracle Verify has its own validators (some are not Markets validators). Markets validators and the owner
  // reach Verify from their dashboards; anyone else on Verify's list gets a Verify page of their own.
  // The same shared check as validatorAccess (one request), so a failed request never reads as "not on the list".
  const verifyValidatorQuery = useVerifyValidatorCheck(address, networkState === "correct");
  // The Verify page only has partner questions, so it is shown only while the Verify pilot is switched on.
  const showVerifyPage = verifyValidatorQuery.data?.enabled === true && verifyValidatorQuery.data?.validator === true && !canAccessValidatorDashboard && !isAdmin;
  // Team wallets (validators and creators) work only in their own area; playing needs a personal wallet.
  // The owner keeps the whole site (and cannot stake or bet: see the market and Quick Rounds panels).
  // Roles come from the server and the chain; the server still checks every permission itself.
  const workspace = useMemo<{ page: Page; kind: "validator" | "creator"; alsoOpens: readonly string[] } | null>(() => {
    if (!address || isAdmin) return null;
    if (walletRole?.humanValidator === true || canAccessValidatorDashboard) return { page: "Validators", kind: "validator", alsoOpens: [] };
    if (showVerifyPage) return { page: "Validators", kind: "validator", alsoOpens: [] };
    if (walletRole?.role === "MARKET_CREATOR") return { page: "Market Creators", kind: "creator", alsoOpens: [] };
    // Support admin uses the wallets listed in REGIONAL_CREATOR_WALLET_ADDRESSES (the former Regional creator role).
    // It may also browse Markets, view-only: every stake, trade and bet control is off for it (viewOnlyWallet).
    if (walletRole?.role === "REGIONAL_CREATOR") return { page: "Support Admin", kind: "creator", alsoOpens: workspaceExtraPages(walletRole.role) };
    return null;
  }, [address, isAdmin, walletRole?.humanValidator, walletRole?.role, canAccessValidatorDashboard, showVerifyPage]);
  // The Support admin wallet looks at markets but can't stake, trade or bet anywhere on the site.
  const viewOnlyWallet = Boolean(address) && isViewOnlyWalletRole(walletRole?.role, isAdmin || walletRole?.isOwner === true);
  // The guide for this wallet's role (owner or validator); other team wallets have none.
  // Everyone else gets the test-token guide, on testnet only. Team wallets never see it.
  const guideKind: GuideKind | null = isAdmin ? "owner"
    : workspace?.kind === "validator" ? "validator"
    : workspace ? null
    : NETWORK.isTestnet ? "tester"
    : null;

  const verifyRosterStatus = validatorAccess.status === "allowed" ? true : validatorAccess.status === "denied" ? false : null;
  const verifyRosterEnabled = validatorAccess.status === "allowed" ? true : null;

  useEffect(() => {
    if (!helpOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setHelpOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [helpOpen]);

  const addressRef = useRef<string | undefined>(address);
  addressRef.current = address;

  const navItems = useMemo<NavItem[]>(() => {
    if (workspace) {
      const icon = workspace.page === "Support Admin" ? LifeBuoy : ShieldCheck;
      const items: NavItem[] = [{ label: workspace.page, icon }];
      if (workspace.alsoOpens.includes("Discover")) items.push({ label: "Discover", icon: Compass });
      if (guideKind) items.push({ label: "Guide", icon: BookOpen });
      return items;
    }
    const items: NavItem[] = [
      { label: "Home", icon: House },
      { label: "Discover", icon: Compass },
      { label: "My Proposals", icon: FileText },
      { label: "Portfolio", icon: BriefcaseBusiness },
      { label: "Leaderboard", icon: Medal },
      { label: "Referrals", icon: Trophy },
    ];

    if (isAdmin) {
      items.push({ label: "Admin", icon: ShieldCheck }, { label: "Guide", icon: BookOpen });
    } else if (walletRole?.role === "MARKET_CREATOR") {
      items.push({ label: "Market Creators", icon: ShieldCheck });
    } else if (walletRole?.role === "REGIONAL_CREATOR") {
      items.push({ label: "Support Admin", icon: LifeBuoy });
    }
    // Owners manage validator operations from the Admin dashboard, so do not show a duplicate Validators page.
    if ((canAccessValidatorDashboard || showVerifyPage) && !isAdmin) {
      items.push({ label: "Validators", icon: ShieldCheck });
    }
    if (showVerifyPage) {
      items.push({ label: "Verify", icon: ShieldCheck });
    }
    if (guideKind === "tester") items.push({ label: "Guide", icon: BookOpen });
    if (settingsEnabled) items.push({ label: "Settings", icon: SettingsIcon });

    return items;
  }, [settingsEnabled, workspace, guideKind, isAdmin, walletRole?.role, canAccessValidatorDashboard, showVerifyPage]);

  const loadMarkets = useCallback((force = false) => {
    if (force || marketsQuery.isStale) void marketsQuery.refetch();
  }, [marketsQuery]);

  const myProposalsQuery = useMyProposals(address);
  const myProposals = myProposalsQuery.data ?? [];
  const myProposalsLoaded = myProposalsQuery.data !== undefined;
  const myProposalsLoading = myProposalsSigning || (myProposalsQuery.data === undefined && myProposalsQuery.fetchStatus === "fetching");
  const myProposalsError = myProposalsSignError ||
    (myProposalsQuery.isError && myProposalsQuery.data === undefined
      ? (isServerWaking(myProposalsQuery.error) ? "The server did not answer in time. Tap Refresh to try again." : friendlyError(myProposalsQuery.error, "Proposals unavailable."))
      : "");
  // The free server sleeps when idle: while it wakes, say so instead of showing an error.
  const serverWaking = (myProposalsQuery.fetchStatus === "fetching" && myProposalsQuery.failureCount > 0) ||
    (roleQuery.fetchStatus === "fetching" && roleQuery.failureCount > 0);

  const leaderboardsQuery = useLeaderboards(page === "Referrals");
  const referralLeaderboard = leaderboardsQuery.data?.referral ?? [];
  const pointsLeaderboard = leaderboardsQuery.data?.points ?? [];
  const seasonLeaderboard = leaderboardsQuery.data?.season ?? [];
  const totalLeaderboard = leaderboardsQuery.data?.total ?? [];
  const referralLeaderboardLoading = leaderboardsQuery.data === undefined && !leaderboardsQuery.isError;
  const referralLeaderboardError = leaderboardsQuery.data === undefined && leaderboardsQuery.isError
    ? friendlyError(leaderboardsQuery.error, "Leaderboard unavailable.")
    : "";
  const personalReferralStats = usePersonalReferralStats(address, page === "Referrals").data ?? null;
  // Username and referral code (owner, 21 Dec 2026): a wallet without them passes the setup page once, right after
  // connecting, before it can use the site.
  const walletProfileQuery = useWalletProfile(address);
  const walletProfile = walletProfileQuery.data && walletProfileQuery.data.address === address?.toLowerCase() ? walletProfileQuery.data : null;
  const showProfileSetup = Boolean(address && walletProfile?.needsSetup && networkState !== "wrong" && !comingSoonChain);

  // The shared link uses the personal code (…?ref=CHIDI) once there is one; links already shared keep working.
  useEffect(() => {
    const code = walletProfile?.referralCode;
    if (!address || !code) return;
    const url = new URL(window.location.origin);
    url.pathname = "/referrals";
    url.searchParams.set("ref", code);
    setReferralLink(url.toString());
    try { window.localStorage.setItem("asset-oracle-referral-link:" + address.toLowerCase(), url.toString()); } catch { /* storage unavailable */ }
  }, [address, walletProfile?.referralCode]);

  async function handleChangeUsername(username: string): Promise<string | null> {
    const requestedAddress = addressRef.current;
    if (!requestedAddress) return "Connect your wallet first.";
    try {
      await ensureWalletSession(requestedAddress, signWalletMessage, () => addressRef.current?.toLowerCase() === requestedAddress.toLowerCase());
      const { profile } = await changeWalletUsername(requestedAddress, username);
      queryClient.setQueryData(queryKeys.walletProfile(requestedAddress), profile);
      void queryClient.invalidateQueries({ queryKey: queryKeys.walletProfile(requestedAddress) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboards });
      return null;
    } catch (error) {
      return friendlyError(error, "Couldn't save your username. Try again.");
    }
  }

  function handleProfileSaved(profile: WalletProfile, referralNote: string | null, referrerSent: boolean) {
    if (!address || profile.address !== address.toLowerCase()) return;
    queryClient.setQueryData(queryKeys.walletProfile(address), profile);
    void queryClient.invalidateQueries({ queryKey: queryKeys.walletProfile(address) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.referralStats(address) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboards });
    if (referralNote) setReferralMessage(referralNote);
    if (referrerSent && !referralNote) {
      try { window.localStorage.removeItem(PENDING_REFERRAL_KEY); } catch { /* storage unavailable */ }
      setPendingReferralCode("");
      const url = new URL(window.location.href);
      if (url.searchParams.has("ref")) {
        url.searchParams.delete("ref");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    }
  }

  const accountQuery = useWalletAccount(address, page === "Claims" || page === "History");
  const accountData = accountQuery.data ?? null;
  const accountDataLoading = accountQuery.data === undefined && accountQuery.fetchStatus === "fetching";
  const accountDataRefreshing = accountQuery.isFetching;
  const accountDataError = accountQuery.isError
    ? friendlyError(accountQuery.error, "Account data unavailable.")
    : "";
  const loadWalletAccountData = useCallback(async () => {
    await accountQuery.refetch();
  }, [accountQuery]);

  // Resolve browser history and direct market-detail links after markets load.
  useEffect(() => {
    const startNavigation = () => setNavigationLoading(true);
    window.addEventListener("asset-oracle:navigation-start", startNavigation);
    return () => window.removeEventListener("asset-oracle:navigation-start", startNavigation);
  }, []);

  useEffect(() => {
    if (!navigationLoading) return;
    const routeDataLoading =
      ((page === "Home" || page === "Markets" || page === "Discover" || page === "Search" || Boolean(selectedMarketId) || Boolean(verificationMarketId)) && marketsLoading) ||
      (page === "My Proposals" && myProposalsLoading) ||
      (page === "Referrals" && referralLeaderboardLoading) ||
      ((page === "Claims" || page === "History") && accountDataLoading);
    if (routeDataLoading) return;

    // Keep the bar up briefly even for instant pages, so every tap visibly registers.
    const timeout = window.setTimeout(() => setNavigationLoading(false), 320);
    return () => window.clearTimeout(timeout);
  }, [
    navigationLoading,
    page,
    selectedMarketId,
    verificationMarketId,
    marketsLoading,
    myProposalsLoading,
    referralLeaderboardLoading,
    accountDataLoading,
  ]);

  useEffect(() => {
    // The phone's Back/Forward get the same smooth change as taps in the app.
    function onPopState(event: PopStateEvent) {
      if (inAppNavigation) syncFromHash(event);
      else runWithTransition(() => syncFromHash(event));
    }
    function syncFromHash(event?: PopStateEvent) {
      if (event) setNavigationLoading(true);
      // Preserve hash-based links such as /#/markets by moving the route into the pathname.
      if (window.location.hash.startsWith("#/")) {
        const hashPath = window.location.hash.slice(1) || "/";
        window.history.replaceState(replacedState(window.history.state), "", `${hashPath}${window.location.search}`);
      }
      // An old Markets page address (a saved link, or Back to an old visit) moves to where that part lives now.
      const moved = legacyMarketsRedirect(window.location.pathname);
      if (moved) window.history.replaceState(window.history.state, "", withQuery(moved, window.location.search));
      const route = parseRoutePath(window.location.pathname);
      // A remembered card (see ui/returnToCard) is kept while a market or its verification page is open and while
      // coming back to the list it was opened from; going anywhere else forgets it.
      const returningToCard = !route.marketId && !route.verificationMarketId && Boolean(spotFor(window.location.pathname));
      if (!route.marketId && !route.verificationMarketId && !returningToCard) forgetCard();
      setPage(route.page);
      setSelectedMarketId(route.marketId);
      setVerificationMarketId(route.verificationMarketId);
      // Back/Forward returns to where the user was on that page. Data is cached, so the page
      // is already full height when this runs.
      const savedScroll = event ? (window.history.state as { scrollY?: unknown } | null)?.scrollY : undefined;
      // Coming back to a remembered card: the list puts that card back in place itself.
      if (!returningToCard && typeof savedScroll === "number" && Number.isFinite(savedScroll)) {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: "instant" })));
      }
    }

    try { window.history.scrollRestoration = "manual"; } catch { /* not supported */ }

    window.addEventListener("popstate", onPopState);
    syncFromHash();

    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Each page has its own title and description in the browser tab and in search results. Personal and
  // restricted pages ask search engines not to list them; testnet is never listed at all.
  useEffect(() => {
    const meta = PAGE_META[page] ?? PAGE_META.Home;
    const marketQuestion = selectedMarketId ? publishedMarkets.find((market) => market.id === selectedMarketId || market.onchainMarketId === selectedMarketId)?.question : undefined;
    document.title = marketQuestion ? `${marketQuestion} | Asset Oracle` : meta.title;
    const setMeta = (selector: string, content: string) => document.querySelector(selector)?.setAttribute("content", content);
    setMeta('meta[name="description"]', marketQuestion ? `${marketQuestion} Predict the outcome on Asset Oracle; the result follows a named data source and is settled on-chain.` : meta.description);
    setMeta('meta[name="robots"]', NETWORK.isTestnet || !meta.index ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    // Each listed page names its own address as canonical (a market: its own /markets/... address), so search
    // engines don't treat it as a copy of the home page.
    const site = NETWORK.siteUrl.replace(/\/+$/, "");
    const ownPath = window.location.pathname.replace(/\/+$/, "") || "/";
    const canonical = `${site}${meta.index && page !== "Not Found" ? ownPath : "/"}`;
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonical);
    setMeta('meta[property="og:url"]', canonical);
  }, [page, selectedMarketId, publishedMarkets]);

  // Back to Home or Discover from a market opened there: the same scroll position, before the page is shown.
  useLayoutEffect(() => {
    if (page === "Markets" || selectedMarketId || verificationMarketId) return;
    const saved = spotFor(window.location.pathname);
    if (!saved) return;
    forgetCard();
    window.scrollTo({ top: saved.scrollY, behavior: "instant" });
    restoreRows(saved);
    pinRememberedCard(saved);
  }, [page, selectedMarketId, verificationMarketId]);

  // Hash-based navigation can preserve the previous scroll position. Start
  // the Terms page at its heading whenever it is opened, including via footer.
  useEffect(() => {
    if (page === "Terms of Service" || page === "Developers" || page === "Agents" || page === "Privacy" || page === "Contact" || page === "FAQ" || page === "Status" || page === "Treasury" || page === "Track Record") {
      if (page === "Agents" && window.location.hash) return;
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [page]);

  useEffect(() => {
    if (marketsLoading) return;

    const route = parseRoutePath(window.location.pathname);
    if (!route.marketId) return;

    const exists = publishedMarkets.some(
      (market) => market.id === route.marketId || market.onchainMarketId === route.marketId,
    );

    if (!exists && !marketsError) {
      // No detail is shown for unknown or unpublished market IDs.
      setSelectedMarketId(null);
    }
  }, [marketsLoading, marketsError, publishedMarkets]);

  useEffect(() => {
    if (address) void revokeStoredWalletSessionForAccountChange(address);
  }, [address]);

  useEffect(() => {
    // Wallet-specific data is cached per wallet, so only the referral link needs swapping here.
    setReferralMessage("");
    let cachedReferralLink: string | null = null;
    try { cachedReferralLink = address ? window.localStorage.getItem("asset-oracle-referral-link:" + address.toLowerCase()) : null; } catch { /* storage unavailable */ }
    setReferralLink(cachedReferralLink ?? "");
    // Not saved on this device? Ask the server for the wallet's existing link (public, no signing).
    if (address && !cachedReferralLink) {
      const requested = address;
      fetch(`${API_BASE_URL}/api/referrals/code/${encodeURIComponent(requested)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { code?: string } | null) => {
          if (!data?.code || addressRef.current?.toLowerCase() !== requested.toLowerCase()) return;
          const url = new URL(window.location.origin);
          url.pathname = "/referrals";
          url.searchParams.set("ref", data.code);
          setReferralLink(url.toString());
          try { window.localStorage.setItem("asset-oracle-referral-link:" + requested.toLowerCase(), url.toString()); } catch { /* storage unavailable */ }
        })
        .catch(() => undefined);
    }
    setMyProposalsSignError("");
  }, [address]);

  const selectedMarket = selectedMarketId
    ? findMarketByRouteKey(publishedMarkets, selectedMarketId) ?? null
    : null;

  function navigateTo(nextPage: Page) {
    returnHashRef.current = null;
    if (nextPage === "Home" || nextPage === "Discover" || nextPage === "Search") {
      void loadMarkets();
    }

    // Start prefetching in the background, but never make navigation wait for the network.
    // The destination renders immediately and its query hooks show cached data or their own
    // lightweight loading state while fresh data arrives.
    void prefetchPageData(queryClient, nextPage, addressRef.current);

    setProposalMessage("");
    setReferralMessage("");
    window.dispatchEvent(new Event("asset-oracle:navigation-start"));
    navigatePath(pathForPage(nextPage), { scrollTop: true });
  }

  function rememberReturnLocation(marketId?: string) {
    const currentRoute = parseRoutePath(window.location.pathname);
    // Avoid stacking detail pages as return destinations; direct links go back to Discover.
    if (currentRoute.marketId || currentRoute.verificationMarketId) {
      returnHashRef.current = null;
      return;
    }
    returnHashRef.current = `${window.location.pathname}${window.location.search}` || "/";
    // Remember the card that was tapped, so coming back lands on it (see ui/returnToCard).
    if (marketId) rememberCard(marketId);
  }

  function openMarket(market: DisplayMarket, side?: "yes" | "no") {
    // Open details for published markets regardless of lifecycle status.
    // On-chain status and deadline checks still disable staking on closed markets.
    rememberReturnLocation(market.id);
    // The new page starts at its top inside the fade: no visible scrolling.
    // A YES / NO tap on a card opens the market with that side picked (?side=yes|no).
    navigatePath(`${pathForPage("Markets", marketRouteKey(market))}${side ? `?side=${side}` : ""}`, { scrollTop: true });
  }

  function goBackToMarkets() {
    // Back to the page the market was opened from (owner, 22 Dec 2026): Home, Discover, a tab, Portfolio, My stats, the
    // bell or another market. Stepping back through the history also restores that page's tab and scroll position.
    // A directly opened detail/verification link has no in-app origin, so it goes to Discover in place.
    const returnHash = returnHashRef.current || "/discover";
    returnHashRef.current = null;
    goBackInApp(() => {
      // Back to the card it was opened from, when there is one; otherwise the list starts at its top.
      navigatePath(returnHash, { replace: true, scrollTop: !spotFor(returnHash.split("?")[0] ?? returnHash) });
    });
  }

  /** A page's own Back button: to the page it was opened from, or `fallback` when it was opened straight from a link. */
  function goBackOr(fallback: Page) {
    goBackInApp(() => navigatePath(pathForPage(fallback), { replace: true, scrollTop: true }));
  }

  function openVerification(market: DisplayMarket) {
    rememberReturnLocation(market.id);
    navigatePath(`/verify/${encodeURIComponent(marketRouteKey(market))}`, { scrollTop: true });
  }

  const marketLifecycle = new Map<string, MarketLifecycle>();
  // Markets whose status so far comes only from the server's list (no chain read yet, nothing saved). They place the
  // card in the right list at once, but have no pool numbers yet and are never saved for the next visit.
  const serverOnlyLifecycle = new Set<string>();
  const changingIndex = new Map(changingChainMarkets.map((market, index) => [market.id, index]));
  const finalIndex = new Map(finalChainMarkets.map((market, index) => [market.id, index]));
  onchainPublishedMarkets.forEach((market) => {
    const changingAt = changingIndex.get(market.id);
    const finalAt = finalIndex.get(market.id);
    const read = changingAt !== undefined ? marketStatusReads.data?.[changingAt] : finalAt !== undefined ? finalStatusReads.data?.[finalAt] : undefined;
    const participantRead = changingAt !== undefined ? marketParticipantReads.data?.[changingAt] : finalAt !== undefined ? finalParticipantReads.data?.[finalAt] : undefined;
    if (read?.status !== "success" || !read.result) {
      // Until this market's chain read arrives, use its last confirmed status, or else the server's.
      const saved = confirmedLifecycleRef.current[market.id];
      if (saved) {
        marketLifecycle.set(market.id, saved);
        return;
      }
      const serverStatus = lifecycleStatusFromName(market.onchainLifecycleStatus);
      if (serverStatus === null) return;
      serverOnlyLifecycle.add(market.id);
      marketLifecycle.set(market.id, {
        status: serverStatus, closeTime: Math.floor(new Date(market.closesAt).getTime() / 1000) || 0, creator: "",
        outcome: 0, resolvedAt: 0, evidenceHash: "", evidenceSource: "", totalYes: 0n, totalNo: 0n, totalStaked: 0n,
        participantCount: null,
      });
      return;
    }
    const onchainMarket = read.result as unknown as {
      creator?: string; status?: bigint; closeTime?: bigint; outcome?: bigint; resolvedAt?: bigint;
      evidenceHash?: string; evidenceSource?: string; totalYes?: bigint; totalNo?: bigint;
      totalStaked?: bigint;
      1?: string; 6?: string; 7?: bigint; 9?: bigint; 10?: bigint; 11?: bigint;
      12?: bigint; 13?: bigint; 14?: bigint; 15?: string;
    };
    // Keep positional fallbacks aligned with the canonical getMarket tuple:
    // id, creator, marketType, stablecoin, question, resolutionRules,
    // evidenceSource, closeTime, challengePeriod, resolvedAt, totalYes,
    // totalNo, totalStaked, outcome, status, evidenceHash.
    const statusValue = onchainMarket.status ?? onchainMarket[14];
    const closeTimeValue = onchainMarket.closeTime ?? onchainMarket[7];
    if (statusValue === undefined) return;
    marketLifecycle.set(market.id, {
      status: Number(statusValue),
      closeTime: closeTimeValue === undefined ? 0 : Number(closeTimeValue),
      creator: String(onchainMarket.creator ?? onchainMarket[1] ?? ""),
      outcome: Number(onchainMarket.outcome ?? onchainMarket[13] ?? 0n),
      resolvedAt: Number(onchainMarket.resolvedAt ?? onchainMarket[9] ?? 0n),
      evidenceHash: String(onchainMarket.evidenceHash ?? onchainMarket[15] ?? ""),
      evidenceSource: String(onchainMarket.evidenceSource ?? onchainMarket[6] ?? ""),
      totalYes: BigInt(onchainMarket.totalYes ?? onchainMarket[10] ?? 0n),
      totalNo: BigInt(onchainMarket.totalNo ?? onchainMarket[11] ?? 0n),
      totalStaked: BigInt((onchainMarket as { totalStaked?: bigint; 12?: bigint }).totalStaked ?? (onchainMarket as { 12?: bigint })[12] ?? 0n),
      participantCount: participantRead?.status === "success"
        ? Number(participantRead.result)
        : null,
    });
  });

  // Save confirmed statuses for the next visit (only after a full, successful read), never the server-only ones.
  const lifecycleUpdatedAt = Math.max(marketStatusReads.dataUpdatedAt, finalStatusReads.dataUpdatedAt);
  useEffect(() => {
    if (!marketStatusReads.isSuccess && !finalStatusReads.isSuccess) return;
    const confirmed = [...marketLifecycle].filter(([id]) => !serverOnlyLifecycle.has(id));
    if (confirmed.length === 0) return;
    confirmedLifecycleRef.current = Object.fromEntries(confirmed);
    writeLifecycleSnapshot(confirmedLifecycleRef.current);
    // marketLifecycle is rebuilt each render; the update time says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lifecycleUpdatedAt, marketStatusReads.isSuccess, finalStatusReads.isSuccess]);
  // Live lists need the pools of the markets that can still change, so they wait for those reads (a few hundred,
  // not every market), unless statuses are already confirmed from an earlier read. If the reads fail, the server's
  // statuses are shown rather than loading cards for ever.
  const lifecycleKnown = onchainPublishedMarkets.length === 0 || changingReadsDone
    || Object.keys(confirmedLifecycleRef.current).length > 0;

  const settledMarkets = publishedMarkets.filter(
    (market) => marketLifecycle.get(market.id)?.status === MARKET_STATUS.SETTLED,
  );
  const liveMarkets = publishedMarkets.filter((market) => {
    const lifecycle = marketLifecycle.get(market.id);
    return lifecycle?.status === MARKET_STATUS.OPEN &&
      lifecycle.closeTime > Math.floor(Date.now() / 1000);
  });
  // Settled markets belong only in the Settled Markets view, not the active catalogue.
  // Unknown or temporarily unreadable lifecycle states remain visible until chain status is confirmed.
  // Live lists show one AssetClaw market too; liveMarketIds below still covers every live market.
  const liveMarketsShown = oneOpenAssetClaw(liveMarkets, () => true);
  // Each market's on-chain numbers: status, people, pool, YES share and when it was decided.
  function withChainStats(market: DisplayMarket): DisplayMarket {
    const stats = marketLifecycle.get(market.id);
    const lifecycleNames = ["OPEN", "CLOSED", "DISPUTED", "SETTLED", "REFUNDABLE", "CANCELLED", "ARBITRATION"] as const;
    return {
      ...market,
      onchainLifecycleStatus: stats ? lifecycleNames[stats.status] ?? "UNKNOWN" : null,
      participantCount: stats?.participantCount ?? null,
      totalStaked: stats ? stats.totalStaked.toString() : null,
      oddsYes: stats && stats.totalYes + stats.totalNo > 0n ? Number((stats.totalYes * 100n) / (stats.totalYes + stats.totalNo)) : null,
      // Final markets (settled, refunded, cancelled): decided at resolvedAt, or at close time for refunds.
      decidedAt: stats && stats.status >= 3 && stats.status <= 5
        ? (stats.resolvedAt > 0 ? stats.resolvedAt * 1000 : new Date(market.closesAt).getTime())
        : null,
    };
  }

  // Owner's request (11 Dec 2026): the Home page's live markets show the most active first.
  const homeMarkets = sortByActivity(liveMarketsShown.map(withChainStats), marketActivity.data, feeDecimals);
  // Home's top row (owner, 22 Dec 2026; Ended since 29 Dec 2026): Trending, Live and Ended, from every market but the range
  // sets (they keep their own cards), most active first. Live markets follow the one-AssetClaw rule above.
  const liveShownIds = new Set(liveMarketsShown.map((market) => market.id));
  const liveIds = new Set(liveMarkets.map((market) => market.id));
  const homeRailMarkets = sortByActivity(
    publishedMarkets.filter((market) => !isRangeMarket(market) && (!liveIds.has(market.id) || liveShownIds.has(market.id))).map(withChainStats),
    marketActivity.data, feeDecimals,
  );

  async function handleLoadMyProposals(options: { automatic?: boolean } = {}) {
    const requestedAddress = addressRef.current;
    if (!requestedAddress) {
      setMyProposalsSignError("Sign in to continue first.");
      return;
    }
    setMyProposalsSigning(true);
    setMyProposalsSignError("");
    try {
      // A signature is needed only when this browser has no session for the wallet yet.
      await ensureWalletSession(
        requestedAddress,
        signWalletMessage,
        () => addressRef.current?.toLowerCase() === requestedAddress.toLowerCase(),
        // Opening My Proposals asks to sign straight away, even when the wallet was connected in another app
        // (owner's request, 7 Dec 2026). A cancelled request still waits for the next tap.
        { allowWithoutTap: options.automatic === true },
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.myProposals(requestedAddress) });
    } catch (error) {
      if (addressRef.current?.toLowerCase() !== requestedAddress.toLowerCase()) return;
      setMyProposalsSignError(friendlyError(error, "Proposals unavailable."));
    } finally {
      if (addressRef.current?.toLowerCase() === requestedAddress.toLowerCase()) setMyProposalsSigning(false);
    }
  }

  // Opening My Proposals asks for the one-time sign-in only when there is no session yet, and
  // only once per wallet per visit; with a session, the cached list loads by itself.
  const proposalsSignInAskedFor = useRef<string | null>(null);
  useEffect(() => {
    if (page !== "My Proposals" || !address || networkState !== "correct") return;
    if (myProposalsQuery.hasSession || myProposalsSigning) return;
    if (proposalsSignInAskedFor.current === address.toLowerCase()) return;
    proposalsSignInAskedFor.current = address.toLowerCase();
    void handleLoadMyProposals({ automatic: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, address, networkState, myProposalsQuery.hasSession]);

  function handleProposalCreated(proposal: StoredMarketProposal) {
    // Sent from Home's "Propose a market": the receipt and "Track my proposal" are on My Proposals.
    if (page !== "My Proposals") navigatePath(`${pathForPage("My Proposals")}/propose`, { scrollTop: true });
    setProposalFormOpen(false);
    setAgentProposalDraft(null);
    setProposalBeingEdited(null);
    setProposalMessage(
      `Proposal submitted successfully. Status: ${proposal.status}. Reference: ${proposal.id}`,
    );
    if (address) void queryClient.invalidateQueries({ queryKey: queryKeys.myProposals(address) });
  }

  function handleProposalUpdated(proposal: StoredMarketProposal) {
    setProposalFormOpen(false);
    setProposalBeingEdited(null);
    if (address) {
      queryClient.setQueryData<StoredMarketProposal[]>(queryKeys.myProposals(address), (current) =>
        (current ?? []).map((item) => item.id === proposal.id ? proposal : item));
    }
    setProposalMessage(`Proposal updated and resubmitted for approval. Status: ${proposal.status}. Reference: ${proposal.id}`);
  }

  async function handleGetReferralLink() {
    const requestedAddress = addressRef.current;
    if (!requestedAddress || !wallet) {
      setReferralMessage("Sign in to continue before generating a referral link.");
      return;
    }
    if (networkState !== "correct") {
      setReferralMessage(`Switch to ${NETWORK.chainName} before continuing.`);
      return;
    }

    setReferralActionLoading(true);
    setReferralMessage("");
    try {
      await ensureWalletSession(
        requestedAddress,
        signWalletMessage,
        () => addressRef.current?.toLowerCase() === requestedAddress.toLowerCase(),
      );
      const { code } = await createReferralCode(requestedAddress);
      void queryClient.invalidateQueries({ queryKey: queryKeys.referralStats(requestedAddress) });
      if (addressRef.current?.toLowerCase() !== requestedAddress.toLowerCase()) return;
      const url = new URL(window.location.href);
      url.searchParams.set("ref", code);
      url.pathname = "/referrals";
      url.hash = "";
      setReferralLink(url.toString());
      try { window.localStorage.setItem("asset-oracle-referral-link:" + requestedAddress.toLowerCase(), url.toString()); } catch { /* storage unavailable */ }
      setReferralMessage("Your referral link is ready. Copy it to share.");
    } catch (error) {
      if (addressRef.current?.toLowerCase() !== requestedAddress.toLowerCase()) return;
      setReferralMessage(friendlyError(error, "Referral link unavailable."));
    } finally {
      if (addressRef.current?.toLowerCase() === requestedAddress.toLowerCase()) {
        setReferralActionLoading(false);
      }
    }
  }

  async function handleAttributeReferral(typedCode?: string) {
    const requestedAddress = addressRef.current;
    const referralCode = typedCode?.trim() || new URLSearchParams(window.location.search).get("ref") || pendingReferralCode;
    if (!requestedAddress || !wallet) {
      setReferralMessage("Sign in to continue to register this referral.");
      return;
    }
    if (networkState !== "correct") {
      setReferralMessage(`Switch to ${NETWORK.chainName} before continuing.`);
      return;
    }
    if (!referralCode) {
      setReferralMessage("Enter the referral code of the person who invited you.");
      return;
    }

    setReferralActionLoading(true);
    setReferralMessage("");
    try {
      await ensureWalletSession(
        requestedAddress,
        signWalletMessage,
        () => addressRef.current?.toLowerCase() === requestedAddress.toLowerCase(),
      );
      const result = await attributeReferral(requestedAddress, referralCode);
      void queryClient.invalidateQueries({ queryKey: queryKeys.referralStats(requestedAddress) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.walletProfile(requestedAddress) });
      // Do not show a message for one wallet after the user switched to another.
      if (addressRef.current?.toLowerCase() !== requestedAddress.toLowerCase()) return;
      setReferralMessage(result.message);
      try { window.localStorage.removeItem(PENDING_REFERRAL_KEY); } catch { /* storage unavailable */ }
      setPendingReferralCode("");
      const url = new URL(window.location.href);
      url.searchParams.delete("ref");
      window.history.replaceState(window.history.state, "", url.toString());
    } catch (error) {
      if (addressRef.current?.toLowerCase() !== requestedAddress.toLowerCase()) return;
      setReferralMessage(friendlyError(error, "Referral registration failed."));
    } finally {
      if (addressRef.current?.toLowerCase() === requestedAddress.toLowerCase()) {
        setReferralActionLoading(false);
      }
    }
  }


  // The bottom bar's Fund button opens "Fund your wallet" over the page (owner, 22 Dec 2026).
  const [fundOpen, setFundOpen] = useState(false);
  function openWalletHelp() {
    openConnectModal?.();
  }
  // "Wallet not connecting? Click here" in the wallet popup opens the "open inside your wallet" sheet.
  const [connectSheetOpen, setConnectSheetOpen] = useState(false);
  useEffect(() => {
    const show = () => setConnectSheetOpen(true);
    window.addEventListener(OPEN_IN_WALLET_EVENT, show);
    return () => window.removeEventListener(OPEN_IN_WALLET_EVENT, show);
  }, []);
  const closeConnectSheet = useCallback(() => setConnectSheetOpen(false), []);

  // Coming back from the wallet app: phones often reload or pause the tab while the wallet is open. When the page
  // becomes visible again with no wallet connected, but a wallet was used before, pick up the session the wallet
  // just approved. It never runs while a connection is already in progress, so it cannot slow one down.
  useEffect(() => {
    let lastTry = 0;
    const resume = () => {
      if (document.visibilityState !== "visible") return;
      if (getAccount(wagmiConfig).status !== "disconnected") return;
      let usedBefore = false;
      try { usedBefore = Boolean(window.localStorage.getItem("wagmi.recentConnectorId")); } catch { usedBefore = false; }
      if (!usedBefore) return;
      const now = Date.now();
      if (now - lastTry < 10_000) return;
      lastTry = now;
      void reconnect(wagmiConfig).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, []);

  function renderContent() {
    if (page === "Settings") {
      return settingsEnabled
        ? <SettingsPage onOpenPortfolio={() => navigateTo("Portfolio")} />
        : <div className="empty-state"><h3>Settings are switched off</h3><p>This page is turned off on this site for now.</p></div>;
    }
    if (page === "Guide") {
      return (
        <RoleGuidePage
          kind={guideKind}
          onOpenMarkets={() => navigateTo("Discover")}
          onOpenQuickRounds={NETWORK.quickRoundsAddress ? () => navigatePath("/?sub=quick-rounds") : undefined}
        />
      );
    }
    if (workspace && page !== workspace.page && !WORKSPACE_OPEN_PAGES.has(page) && !workspace.alsoOpens.includes(page)) {
      return (
        <div className="empty-state">
          <h3>This is a {workspace.kind} wallet</h3>
          <p>Use a personal wallet to play. This wallet only opens the {workspace.page} page{workspace.alsoOpens.length > 0 ? ` and ${workspace.alsoOpens.join(", ")} (view only)` : ""}.</p>
          <button className="primary-button" type="button" onClick={() => navigateTo(workspace.page)}>
            Go to {workspace.page}
          </button>
        </div>
      );
    }
    if (verificationMarketId && marketsLoading) {
      return <div className="empty-state" role="status"><h3>Loading verification record</h3><p>Retrieving the market and its on-chain result.</p></div>;
    }

    if (verificationMarketId && !marketsLoading) {
      const market = findMarketByRouteKey(publishedMarkets, verificationMarketId);
      if (!market) return <div className="empty-state"><h3>Verification record unavailable</h3><p>This market has not been found in the published market records.</p><button className="primary-button" type="button" onClick={goBackToMarkets}>Back to settled markets</button></div>;
      const record = marketLifecycle.get(market.id);
      if (record && serverOnlyLifecycle.has(market.id) && !finalReadsDone) {
        return <div className="empty-state" role="status"><h3>Loading verification record</h3><p>Retrieving the market and its on-chain result.</p></div>;
      }
      if (!record || serverOnlyLifecycle.has(market.id) || record.status !== MARKET_STATUS.SETTLED) return <div className="empty-state"><h3>Market not confirmed as settled</h3><p>Verification details are shown only after the on-chain market status confirms settlement.</p><button className="primary-button" type="button" onClick={goBackToMarkets}>Back</button></div>;
      return <MarketVerificationPage market={market} outcome={record.outcome} resolvedAt={record.resolvedAt} evidenceHash={record.evidenceHash} evidenceSource={record.evidenceSource} managerAddress={market.onchainManagerAddress} onBack={goBackToMarkets} backLabel={returnHashRef.current === "/" ? "Back to home" : "Back"} />;
    }

    if (selectedMarketId && marketsLoading) {
      return (
        <div className="empty-state" role="status">
          <h3>Loading published markets</h3>
          <p>Retrieving approved markets from Asset Oracle.</p>
        </div>
      );
    }

    if (selectedMarket) {
      const lifecycle = marketLifecycle.get(selectedMarket.id);
      // Published market details remain publicly readable in every lifecycle state.
      // The marketClosed flag below still prevents participation when the market is not open.
      const marketClosed = !(
        lifecycle &&
        lifecycle.status === MARKET_STATUS.OPEN &&
        lifecycle.closeTime > Math.floor(Date.now() / 1000)
      );
      return (
        <MarketDetailPage
          question={selectedMarket.question}
          category={selectedMarket.label}
          description={selectedMarket.description}
          closesAt={formatDate(selectedMarket.closesAt)}
          endDate={formatDate(selectedMarket.resolvesAt)}
          resolutionRule={selectedMarket.resolutionRule}
          onchainMarketId={selectedMarket.onchainMarketId}
          onchainManagerAddress={selectedMarket.onchainManagerAddress}
          onchainCloseTime={Math.floor(new Date(selectedMarket.closesAt).getTime() / 1000)}
          onchainTxHash={selectedMarket.onchainTxHash}
          proposalId={selectedMarket.id}
          headlineAt={selectedMarket.headlineAt ?? null}
          influence={selectedMarket.influence ?? null}
          marketClosed={marketClosed}
          participantCount={lifecycle?.participantCount ?? null}
          totalStaked={lifecycle ? lifecycle.totalStaked.toString() : null}
          stakeSplit={(() => {
            const totalYes = lifecycle?.totalYes ?? 0n;
            const totalNo = lifecycle?.totalNo ?? 0n;
            const total = totalYes + totalNo;
            if (total <= 0n) return { hasSideStake: false, yesPercent: 0, noPercent: 0 };
            const yesPercent = Number((totalYes * 10000n) / total) / 100;
            return { hasSideStake: true, yesPercent, noPercent: 100 - yesPercent };
          })()}
          onBack={goBackToMarkets}
          backLabel={returnHashRef.current === "/" ? "Back to home" : "Back"}
        />
      );
    }

    if (selectedMarketId && !marketsLoading) {
      return (
        <div className="empty-state">
          <h3>Market not found</h3>
          <p>This market is unavailable or has not been published.</p>
          <button
            className="primary-button"
            type="button"
            onClick={goBackToMarkets}
          >
            Back
          </button>
        </div>
      );
    }

    // /markets/<id> for a market that isn't published: the list page that used to be here is gone (22 Dec 2026).
    if (page === "Markets") {
      return (
        <div className="empty-state">
          <h3>Market not found</h3>
          <p>This market is unavailable or has not been published.</p>
          <button className="primary-button" type="button" onClick={() => navigateTo("Discover")}>Go to Discover</button>
        </div>
      );
    }

    if (page === "Home") {
      return (
        <>
        <HomePage
          markets={homeMarkets}
          railMarkets={homeRailMarkets}
          liveMarketIds={new Set(liveMarkets.map((market) => market.id))}
          marketsLoading={marketsLoading || !lifecycleKnown}
          marketsError={marketsError}
          onOpenMarket={openMarket}
          onOpenAgents={NETWORK.isTestnet ? undefined : () => navigateTo("Agents")}
          rangeMarkets={publishedMarkets.filter(isRangeMarket).map(withChainStats)}
          settledMarketIds={new Set(settledMarkets.map((market) => market.id))}
          marketOutcomes={new Map(settledMarkets.map((market) => [market.id, marketLifecycle.get(market.id)?.outcome ?? 0]))}
          onVerify={openVerification}
          onRetryMarkets={() => void loadMarkets(true)}
          onPropose={() => {
            setProposalMessage("");
            setProposalBeingEdited(null);
            setProposalFormOpen(true);
          }}
        />
        </>
      );
    }

    if (page === "Discover") {
      return (
        <DiscoverPage markets={homeMarkets} otherMarkets={homeRailMarkets} liveMarketIds={new Set(liveMarkets.map((market) => market.id))}
          settledMarketIds={new Set(settledMarkets.map((market) => market.id))} marketsLoading={marketsLoading || !lifecycleKnown}
          marketsError={marketsError} onRetryMarkets={() => void loadMarkets(true)} onOpenMarket={openMarket} onVerify={openVerification} />
      );
    }

    if (page === "Search") {
      return (
        <SearchPage markets={homeRailMarkets} liveMarketIds={new Set(liveMarkets.map((market) => market.id))}
          settledMarketIds={new Set(settledMarkets.map((market) => market.id))} marketsLoading={marketsLoading || !lifecycleKnown}
          onOpenMarket={openMarket} onVerify={openVerification} />
      );
    }

    if (page === "My Proposals") {
      return (
        <MyProposalsPage
          walletConnected={Boolean(wallet)}
          onPropose={() => {
            setProposalMessage("");
            setProposalBeingEdited(null);
            setProposalFormOpen(true);
          }}
          proposalMessage={proposalMessage}
          proposals={myProposals}
          loading={myProposalsLoading}
          loaded={myProposalsLoaded}
          error={myProposalsError}
          serverWaking={serverWaking}
          hasSession={myProposalsQuery.hasSession}
          onConnect={openWalletHelp}
          onLoad={() => void handleLoadMyProposals()}
          onEdit={(proposal) => { setProposalBeingEdited(proposal); setProposalFormOpen(true); }}
          walletRole={walletRole}
          roleError={roleError}
          verifyRosterStatus={verifyRosterStatus}
          verifyRosterEnabled={verifyRosterEnabled}
        />
      );
    }

    if (page === "Portfolio") {
      return (
        <>
          <PortfolioTabs page={page} onNavigate={navigateTo} />
          <Portfolio
            address={address}
            onConnect={openWalletHelp}
            networkState={networkState}
            onSwitchNetwork={handleSwitchNetwork}
            onFund={() => setFundOpen(true)}
            onNavigate={navigateTo}
            onOpenMarket={(marketId) => navigatePath(pathForPage("Markets", marketId), { scrollTop: true })}
          />
          {/* Mainnet only (Markets V6): rolling parlays. Hidden when no parlay contract is set. */}
          <MyParlays />
          {/* Mainnet has its own Telegram bot (13 Dec 2026); personal alerts are mainnet's only. */}
          {!NETWORK.isTestnet && <TelegramAlertsCard address={address} />}
        </>
      );
    }

    if (page === "Ambassador") {
      return <AmbassadorPage address={address ?? null} signMessage={signWalletMessage} onConnect={openWalletHelp} />;
    }

    if (page === "Referrals") {
      return (
        <ReferralsPage
          address={address}
          teamRole={walletRole?.isOwner || isAdmin ? "owner" : walletRole?.humanValidator === true || validatorAccess.status === "allowed" ? "validator" : walletRole?.role === "MARKET_CREATOR" ? "market creator" : null}
          personalStats={personalReferralStats}
          message={referralMessage}
          referralLink={referralLink}
          referralCode={new URLSearchParams(window.location.search).get("ref") || pendingReferralCode}
          leaderboard={referralLeaderboard}
          pointsLeaderboard={pointsLeaderboard}
          seasonLeaderboard={seasonLeaderboard}
          totalLeaderboard={totalLeaderboard}
          leaderboardLoading={referralLeaderboardLoading}
          leaderboardError={referralLeaderboardError}
          actionLoading={referralActionLoading}
          onGetReferralLink={() => void handleGetReferralLink()}
          onAttributeReferral={(code) => void handleAttributeReferral(code)}
          profile={walletProfile}
          onChangeUsername={handleChangeUsername}
          onRetryLeaderboard={() => void leaderboardsQuery.refetch()}
        />
      );
    }

    if (page === "Terms of Service") {
      return <TermsOfServicePage onBack={() => goBackOr("Home")} />;
    }

    if (page === "Developers") {
      return <DevelopersPage onBack={() => goBackOr("Home")} onOpenContact={() => navigateTo("Contact")} />;
    }

    if (page === "Agents") {
      return <AgentsPage onBack={() => goBackOr("Home")} onOpenDevelopers={() => navigateTo("Developers")} />;
    }

    if (page === "Privacy") {
      return <PrivacyPage onBack={() => goBackOr("Home")} />;
    }

    if (page === "Contact") {
      return <ContactPage onBack={() => goBackOr("Home")} />;
    }

    if (page === "FAQ") {
      return <FaqPage />;
    }

    if (page === "Not Found") {
      return (
        <section className="page-section">
          <div className="empty-state" role="status">
            <h1>Page not found</h1>
            <p>This address does not exist on Asset Oracle.</p>
            <button className="primary-button" type="button" onClick={() => navigateTo("Home")}>Go to the home page</button>
          </div>
        </section>
      );
    }

    if (page === "Status") {
      return <StatusPage />;
    }

    if (page === "Treasury") {
      return <TreasuryPage />;
    }

    // The track record has its own page, linked only from the footer (owner, 22 Dec 2026).
    if (page === "Track Record") {
      return (
        <section className="page-section" aria-labelledby="track-record-title">
          <h1 id="track-record-title" className="visually-hidden">Track record</h1>
          <TrackRecordPanel onOpenVerification={(marketId) => { rememberReturnLocation(marketId); navigatePath(`/verify/${encodeURIComponent(marketId)}`, { scrollTop: true }); }} />
        </section>
      );
    }

    if (page === "Leaderboard") {
      return <LeaderboardPage address={address} onBack={() => goBackOr("Portfolio")} />;
    }

    if (page === "Match Cards") return <MatchCardsPage />;

    if (page === "Stats") {
      return (
        <>
          <PortfolioTabs page={page} onNavigate={navigateTo} />
          <StatsPage onOpenMarket={(marketId) => navigatePath(pathForPage("Markets", marketId), { scrollTop: true })} />
        </>
      );
    }

    if (page === "Validators") {
      if (walletReconnecting || networkState === "detecting") return <RoleCheckSkeleton />;
      if (!wallet) {
        return <div className="empty-state"><h3>Connect a validator wallet</h3><p>Connect one of the five validator wallets to open the validator dashboard.</p><button className="primary-button" type="button" onClick={openWalletHelp}>Connect wallet</button></div>;
      }
      if (validatorAccess.status === "checking" && !showVerifyPage) return <RoleCheckSkeleton />;
      if (validatorAccess.status === "unavailable" && !showVerifyPage) {
        return <div className="empty-state"><h3>Unable to check validator access</h3><p>The network did not answer after several tries. Check your connection, then retry.</p><button className="secondary-button" type="button" onClick={validatorAccess.retry}>Retry check</button></div>;
      }
      if (validatorAccess.status === "denied" && !showVerifyPage) {
        return <div className="empty-state"><h3>Access restricted</h3><p>{validatorAccess.backendListsWallet
          ? "This wallet is on Asset Oracle's validator list, but the on-chain market manager does not recognise it as a validator, so its votes would be rejected. Contact the owner to check the validator roster."
          : "Only the five validator wallets can use this dashboard. Connect a validator wallet to continue."}</p></div>;
      }
      return <ValidatorDashboard />;
    }

    if (page === "Verify") {
      if (walletReconnecting || networkState === "detecting") return <RoleCheckSkeleton />;
      if (!wallet || !address) {
        return <div className="empty-state"><h3>Connect a validator wallet</h3><p>Connect your Asset Oracle Verify validator wallet to review partner questions.</p><button className="primary-button" type="button" onClick={openWalletHelp}>Connect wallet</button></div>;
      }
      // The backend decides access; this page only shows what it allows.
      return <section className="validator-dashboard page-section"><header className="section-heading"><div><span className="eyebrow"><ShieldCheck size={14} /> ASSET ORACLE VERIFY</span><h1>Partner questions</h1></div></header><PartnerQuestionsPanel address={address} signMessage={signWalletMessage} /></section>;
    }

    if (page === "Support Admin") {
      if (walletReconnecting || networkState === "detecting" || (!walletRole && roleQuery.fetchStatus === "fetching")) return <RoleCheckSkeleton />;
      if (!address || walletRole?.role !== "REGIONAL_CREATOR") {
        return <div className="empty-state"><h3>Support admin access unavailable</h3><p>{roleError || "This page is for the Support admin wallet. Connect the wallet the owner added."}</p>{roleError && <button className="secondary-button" type="button" onClick={() => void roleQuery.refetch()}>Retry check</button>}</div>;
      }
      return <SupportAdminPage />;
    }

    if (page === "Market Creators") {
      if (walletReconnecting || networkState === "detecting" || (!walletRole && roleQuery.fetchStatus === "fetching")) return <RoleCheckSkeleton />;
      if (walletRole?.role !== "MARKET_CREATOR" || walletRole.permissions.approveOrRejectProposals !== true) {
        return <div className="empty-state"><h3>Market creator access unavailable</h3><p>{roleError || "This dashboard is restricted to configured market creator wallets."}</p>{roleError && <button className="secondary-button" type="button" onClick={() => void roleQuery.refetch()}>Retry check</button>}</div>;
      }
      return <AdminDashboard address={address} role="MARKET_CREATOR" signMessage={signWalletMessage} />;
    }

    if (page === "Admin") {
      if (walletReconnecting || networkState === "detecting" || (!isAdmin && !walletRole && roleQuery.fetchStatus === "fetching")) return <RoleCheckSkeleton />;
      if (!isAdmin) {
        // A failed role check is not a "no": say the check failed and offer a retry.
        if (roleError) {
          return <div className="empty-state"><h3>Unable to check admin access</h3><p>{roleError}</p><button className="secondary-button" type="button" onClick={() => void roleQuery.refetch()}>Retry check</button></div>;
        }
        return (
          <div className="empty-state">
            <h3>Admin access unavailable</h3>
            <p>This account is not configured as an administrator.</p>
          </div>
        );
      }

      return (
        <AdminDashboard
          address={address}
          role={walletRole?.role ?? (isAdmin ? "OWNER" : "USER") as WalletRole}
          signMessage={signWalletMessage}
        />
      );
    }

    return (
      <>
      <PortfolioTabs page={page} onNavigate={navigateTo} />
      <AccountPage
        page={page}
        walletConnected={Boolean(wallet)}
        address={address}
        accountData={accountData}
        loading={accountDataLoading}
        refreshing={accountDataRefreshing}
        error={accountDataError}
        onRetry={loadWalletAccountData}
        onConnect={openWalletHelp}
      />
      </>
    );
  }

  if (siteBlocked) {
    return (
      <div className="site-blocked" role="main">
        <div>
          <h1>Not available in your country</h1>
          <p>Asset Oracle isn't offered where you are. Your funds stay in your own wallet, and anything on-chain is unaffected.</p>
        </div>
      </div>
    );
  }

  return (
    <ViewOnlyWalletContext.Provider value={viewOnlyWallet}>
    <div className="app">
      <div
        className={navigationLoading ? "page-load-progress is-loading" : navigationDone ? "page-load-progress is-done" : "page-load-progress"}
        role="progressbar"
        aria-label="Loading page"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={navigationLoading ? 70 : 100}
      >
        <span />
      </div>
      <ConnectWalletSheet open={connectSheetOpen} onClose={closeConnectSheet} />
      {/* The 18+ real-money notice is mainnet only (owner, 21 Dec 2026). */}
      {/* The setup page carries the same 18+ box, so the separate notice waits until setup is done. */}
      {!showProfileSetup && !comingSoonChain && (walletProfile || walletProfileQuery.isError) && !NETWORK.isTestnet && <RiskNotice />}
      {showProfileSetup && address && walletProfile && (
        <ProfileSetupPage
          key={address.toLowerCase()}
          address={address}
          profile={walletProfile}
          isOwner={Boolean(walletRole?.isOwner || isAdmin)}
          linkReferralCode={new URLSearchParams(window.location.search).get("ref") || pendingReferralCode}
          signWalletMessage={signWalletMessage}
          isCurrentWallet={() => addressRef.current?.toLowerCase() === address.toLowerCase()}
          onSaved={handleProfileSaved}
          onDisconnect={() => void handleDisconnectWallet()}
        />
      )}
      <Header
        page={page}
        navItems={navItems}
        wallet={wallet}
        walletBusy={walletBusy}
        onNavigate={navigateTo}
        onConnect={openWalletHelp}
        onOpenAccount={() => void handleOpenAccount()}
        onDisconnect={() => void handleDisconnectWallet()}
        onOpenMarketById={(marketId) => navigatePath(pathForPage("Markets", String(marketId)), { scrollTop: true })}
        showPageLinks={!workspace}
        fundOpen={fundOpen}
        onFund={() => setFundOpen(true)}
      />

      {walletMessage && (
        <p className="wallet-message" role="status">
          {walletMessage}
        </p>
      )}

      {comingSoonChain ? (
        // A wallet on BNB Smart Chain or Base before the owner releases it sees only "coming soon", on every page.
        <main className="page-content">
          <ChainComingSoon chain={comingSoonChain} onSwitch={handleSwitchNetwork} onDisconnect={() => void handleDisconnectWallet()} />
        </main>
      ) : (<>
      <WrongNetworkBanner networkState={networkState} onSwitch={handleSwitchNetwork} onDisconnect={() => void handleDisconnectWallet()} />
      {networkState !== "wrong" && <AgentChainBanner onSwitch={handleSwitchNetwork} />}
      <ExtensionBrowserTip connected={Boolean(address)} />
      <ParlaySlipBar />

      <main key={page} className="page-content">
        <FirstPredictionGuide connected={Boolean(address) && !isAdmin && !workspace} page={page} onOpenMarkets={() => navigateTo("Discover")} />
        <Suspense fallback={<RoleCheckSkeleton />}>
          {renderContent()}
        </Suspense>
      </main>

      {!workspace && <BottomBar page={page} fundOpen={fundOpen} onNavigate={navigateTo} onFund={() => setFundOpen(true)} />}
      {fundOpen && <FundSheet onClose={() => setFundOpen(false)} onConnect={openWalletHelp} />}
      </>)}

      <Footer
        pathFor={pathForPage}
        onNavigate={navigateTo}
        onOpenHelp={() => setHelpOpen(true)}
      />



      {helpOpen && (
        <div className="help-overlay" role="presentation" onClick={() => setHelpOpen(false)}>
          <section
            className="help-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="help-dialog-header">
              <div className="help-dialog-heading">
                <span className="help-dialog-icon"><CircleHelp size={22} aria-hidden="true" /></span>
                <div>
                  <p className="help-eyebrow">ASSET ORACLE GUIDE</p>
                  <h2 id="help-dialog-title">How can we help?</h2>
                </div>
              </div>
              <button className="help-close-button" type="button" onClick={() => setHelpOpen(false)} aria-label="Close help">
                <X size={20} />
              </button>
            </div>

            <p className="help-intro">A quick guide to exploring markets and using the platform safely.</p>

            <div className="help-topics">
              <article className="help-topic">
                <span className="help-topic-number">01</span>
                <div>
                  <h3>Explore markets</h3>
                  <p><strong>Home</strong> shows trending markets and every live market by category; <strong>Crypto</strong> holds <strong>Quick Rounds</strong> (5-minute up/down rounds on coin and gold prices) and <strong>Range</strong>; exchange-rate markets are under <strong>Economics</strong> &gt; <strong>FX rate</strong>. <strong>Discover</strong> lists every market by category, with markets waiting for a result at the end. Once your wallet is connected, every page is in the menu under the wallet button. <strong>My Proposals</strong> lets you suggest a market.</p>
                </div>
              </article>
              <article className="help-topic">
                <span className="help-topic-number">02</span>
                <div>
                  <h3>Read the market details</h3>
                  <p>Before taking any action, review the market question, closing time, resolution time, and resolution rules. Those rules explain what evidence determines the outcome.</p>
                </div>
              </article>
              <article className="help-topic">
                <span className="help-topic-number">03</span>
                <div>
                  <h3>Sign in to continue</h3>
                  <p>Use a wallet you control and check every request before approving it. The app is configured for {NETWORK.chainName} (Chain ID {NETWORK.chainId}). Never share your recovery phrase or private keys.</p>
                </div>
              </article>
              <article className="help-topic">
                <span className="help-topic-number">04</span>
                <div>
                  <h3>Proposals and your account</h3>
                  <p>Use <strong>My Proposals</strong> to follow your proposals. <strong>Portfolio</strong> has three tabs: <strong>Overview</strong> (balance and positions), <strong>Claims</strong> (winnings and refunds from markets) and <strong>History</strong> (your transactions).</p>
                </div>
              </article>
              <article className="help-topic">
                <span className="help-topic-number">05</span>
                <div>
                  <h3>Stay safe</h3>
                  <p>{NETWORK.isTestnet
                    ? "Asset Oracle is a developing testnet platform. Market availability and features can change; do not assume a market action is enabled just because a market is visible. Testnet assets may have no real-world value. This platform is not financial advice."
                    : `Asset Oracle runs on ${releasedChainNames("and")} mainnet with real ${NETWORK.feeToken.symbol}. Market availability and features can change; do not assume a market action is enabled just because a market is visible. Only stake what you can afford to lose. This platform is not financial advice.`}</p>
                </div>
              </article>
            </div>
            <button type="button" className="primary-button help-faq-button" onClick={() => { setHelpOpen(false); navigateTo("FAQ"); }}>Read all questions (FAQ)</button>

            <div className="help-dialog-footer">
              <span>Still need assistance?</span>
              <div className="help-contact-links">
                <a href="https://t.me/assetoracle" target="_blank" rel="noopener noreferrer">Telegram</a>
                <a href="https://discord.gg/2HfFcsWEFq" target="_blank" rel="noopener noreferrer">Discord</a>
              </div>
            </div>
          </section>
        </div>
      )}

      {proposalFormOpen && (
        <Suspense fallback={null}>
        <MarketProposalForm
          address={address ?? ""}
          signMessage={signWalletMessage}
          onClose={() => { setProposalFormOpen(false); setAgentProposalDraft(null); }}
          onCreated={handleProposalCreated}
          initialProposal={proposalBeingEdited}
          agentDraft={agentProposalDraft}
          onUpdated={handleProposalUpdated}
        />
        </Suspense>
      )}
    </div>
    </ViewOnlyWalletContext.Provider>
  );
}
