import { useMemo, useState } from "react";
import { OwlletFundsBanner } from "./OwlletPay";
import "../portfolioTokenCards.css";
import "./portfolio/portfolioPage.css";
import { NetworkStatusPill } from "./NetworkStatusLine";
import PointsCard from "./PointsCard";
import ResponsiblePlayPanel from "./ResponsiblePlayPanel";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import {
  ArrowDownUp,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Flame,
  History,
  Layers,
  RefreshCw,
  Share2,
  Star,
  Target,
  Trophy,
  WalletCards,
  Zap,
} from "lucide-react";
import { NETWORK } from "../config/network";
import { useActiveChainProfile } from "../config/activeChain";
import { queryKeys, useTokenBalances, useWalletAccount, useWalletProfile } from "../data/queries";
import { getPointsBoard, getPointsSummary, getWalletStats } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { MarketGridSkeleton, ValueSkeleton } from "./Skeletons";
import LocalAmount from "./LocalAmount";
import { useMaskedAmount } from "../settings/SettingsContext";
import { stablecoinName } from "../utils/bridgedStablecoin";
import { describePosition } from "../utils/positionStatus";
import { filterPositions, type PositionFilter, type PositionSort } from "../utils/positionFilters";
import MyOpenOrders from "./MyOpenOrders";
import { displayName } from "../utils/profileRules";
import { shortWallet } from "../utils/ambassadors";
import { badgeShowcase, moveLabel, PNL_RANGES, pnlPath, pnlSeries, pnlShareText, signedDollars, tradingSummary, type PnlRange } from "../utils/portfolioStats";
import type { Page } from "./Nav";
import WalletAvatar from "./WalletAvatar";
import BadgeArt from "./art/BadgeArt";

type PortfolioProps = {
  address?: Address;
  onConnect: () => void;
  networkState: "disconnected" | "detecting" | "correct" | "wrong";
  onSwitchNetwork: (chainId?: number) => Promise<boolean>;
  /** Opens the same Fund panel as the bottom bar's Fund button. */
  onFund: () => void;
  onNavigate: (page: Page) => void;
  /** Opens a market page by its on-chain number (from an open order). */
  onOpenMarket?: (marketId: string) => void;
};

function formatBalance(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return value;
  if (number === 0) return "0";
  if (number < 0.000001) return "< 0.000001";
  return number.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

const USDT_LOGO_URL = "https://assets.coingecko.com/coins/images/325/small/Tether.png";
/** USDC's own logo (owner, 22 Dec 2026), served from our site so it always loads. */
const USDC_LOGO_URL = "/tokens/usdc.svg";
const POSITIONS_SHOWN = 5;
const CHART_W = 340;
const CHART_H = 130;

/**
 * Portfolio (owner, 22 Dec 2026, built from the approved preview): a greeting with the wallet, the badge showcase,
 * the USDT and gas-token balances as before with one Add / Withdraw funds button (the bottom bar's Fund panel, so
 * computers can fund from here too), profit and loss over 1d / 7d / 30d / All, trading stats, win rate and streak,
 * this week's rank, a Share on X button and the positions. Owllet Pay stays on computers only; on phones Fund covers it.
 */
export default function Portfolio({ address, onConnect, networkState, onSwitchNetwork, onFund, onNavigate, onOpenMarket }: PortfolioProps) {
  const hide = useMaskedAmount();
  // Mainnet: the chain the wallet is on (Asset Chain, BNB Smart Chain or Base), with that chain's USDT and explorer.
  const chain = useActiveChainProfile();
  const CHAIN_ID = chain.chainId;
  const EXPLORER = chain.explorerUrl;
  const FEE_TOKEN_SYMBOL = chain.feeToken.symbol;
  const queryClient = useQueryClient();
  const [usdtLogoFailed, setUsdtLogoFailed] = useState(false);
  const [range, setRange] = useState<PnlRange>("7d");
  const [copied, setCopied] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<PositionFilter>({ state: "All", sort: "Newest", query: "", hideSmall: true });
  const wallet = address && isAddress(address) ? address : undefined;

  // Balances refresh every 15 seconds in the background; the last value stays on screen meanwhile.
  const balancesQuery = useTokenBalances(wallet);
  const balancesFirstLoad = balancesQuery.data === undefined && !balancesQuery.isError;
  const balancesError = balancesQuery.data === undefined && balancesQuery.isError ? friendlyError(balancesQuery.error, "Balance unavailable.") : "";
  const fee = { balance: balancesQuery.data?.fee.balance ?? "", error: balancesError || balancesQuery.data?.fee.error || "" };
  const gas = { balance: balancesQuery.data?.rwa.balance ?? "", error: balancesError || balancesQuery.data?.rwa.error || "" };
  const balancesRefreshing = balancesQuery.isFetching;

  // Positions are shared with Claims and History, so opening any of them fills the others.
  const accountQuery = useWalletAccount(wallet, true);
  const accountData = accountQuery.data ?? null;
  const accountLoading = accountQuery.data === undefined && accountQuery.fetchStatus === "fetching";
  const accountRefreshing = accountQuery.isFetching;
  const accountError = accountQuery.isError && !accountQuery.data ? friendlyError(accountQuery.error, "Unable to load your market positions.") : "";

  const profile = useWalletProfile(wallet);
  const stats = useQuery({ queryKey: ["wallet-stats", (wallet ?? "").toLowerCase()], queryFn: () => getWalletStats(wallet!), enabled: Boolean(wallet), staleTime: 60_000 });
  const points = useQuery({ queryKey: ["points-summary", (wallet ?? "").toLowerCase()], queryFn: () => getPointsSummary(wallet!), enabled: Boolean(wallet), staleTime: 60_000 });
  const board = useQuery({ queryKey: ["points-board", "week", "all", (wallet ?? "").toLowerCase()], queryFn: () => getPointsBoard("week", "all", wallet), enabled: Boolean(wallet), staleTime: 60_000, retry: 1 });

  const positions = useMemo(() => accountData?.positions ?? [], [accountData]);
  const history = useMemo(() => accountData?.history ?? [], [accountData]);
  const series = useMemo(() => pnlSeries(positions, history, range), [positions, history, range]);
  const chart = useMemo(() => pnlPath(series.points, CHART_W, CHART_H), [series]);
  const trading = useMemo(() => tradingSummary(positions), [positions]);
  const badges = badgeShowcase((stats.data?.badges ?? []).map((badge) => badge.id), points.data?.allTime ?? 0);
  const earnedCount = badges.filter((badge) => badge.earned).length;
  const filtered = useMemo(() => filterPositions(positions, filter), [positions, filter]);
  const sortedPositions = filtered.shown;
  const you = board.data?.you ?? null;
  const name = wallet ? displayName(profile.data?.username, shortWallet(wallet)) : "";
  const winRate = stats.data?.winRate ?? null;

  async function copyWallet() {
    if (!wallet) return;
    try {
      await navigator.clipboard.writeText(wallet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* the browser refused the clipboard */ }
  }

  function sharePnl() {
    if (!wallet) return;
    const text = pnlShareText(series.total, range, winRate);
    const link = `${window.location.origin}/stats?wallet=${wallet}`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`, "_blank", "noopener,noreferrer");
  }

  const networkBanner = (
    <div className="portfolio-network-banner">
      <span className="network-dot" />
      <div>
        <strong>{chain.name}</strong>
        <p>Chain ID: {CHAIN_ID}</p>
      </div>
      <NetworkStatusPill networkState={networkState} onSwitch={onSwitchNetwork} />
      <a href={EXPLORER} target="_blank" rel="noopener noreferrer" aria-label={`Open ${chain.name} explorer`}><ExternalLink size={17} /></a>
    </div>
  );

  if (!wallet) {
    return (
      <section className="page-section account-page pf-page">
        {networkBanner}
        <div className="account-empty-state">
          <div className="account-empty-icon"><WalletCards size={25} /></div>
          <h2>Sign in to continue</h2>
          <p>Sign in to view your {FEE_TOKEN_SYMBOL} and {chain.nativeSymbol} balances.</p>
          <button className="primary-button" type="button" onClick={onConnect}>Connect wallet</button>
        </div>
      </section>
    );
  }

  const feeLogo = FEE_TOKEN_SYMBOL === "USDT" ? USDT_LOGO_URL : FEE_TOKEN_SYMBOL === "USDC" ? USDC_LOGO_URL : null;
  const feeIcon = feeLogo && !usdtLogoFailed
    ? <img src={feeLogo} width={40} height={40} alt="" onError={() => setUsdtLogoFailed(true)} />
    : <span className="pf-token-fallback" aria-hidden="true">{FEE_TOKEN_SYMBOL}</span>;
  const moveText = you
    ? you.move === null ? "New on the board this week"
      : you.move === 0 ? "Same place as last week"
      : you.move > 0 ? `Up ${you.move} ${you.move === 1 ? "place" : "places"} since last week`
      : `Down ${-you.move} ${you.move === -1 ? "place" : "places"} since last week`
    : "";

  return (
    <section className="page-section account-page pf-page">
      <div className="pf-hello">
        <WalletAvatar wallet={wallet} name={name} className="pf-avatar" />
        <div className="pf-hello-text">
          <h1>Hello, <span>{name}</span></h1>
          <button type="button" className="pf-chip" onClick={() => void copyWallet()} aria-label={copied ? "Wallet address copied" : "Copy wallet address"}>
            {shortWallet(wallet)} {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      <div className="pf-card pf-badges">
        <div className="pf-card-head"><span>Badge showcase</span><small>{earnedCount} of {badges.length} earned</small></div>
        <ul className="pf-badge-row">
          {badges.map((badge) => (
            <li key={badge.id} className={badge.earned ? `pf-badge is-${badge.tone}` : "pf-badge is-locked"} title={`${badge.label}: ${badge.detail}${badge.earned ? "" : " (not earned yet)"}`}>
              <span className="pf-badge-mark"><BadgeArt id={badge.id} earned={badge.earned} /></span>
              <span className="pf-badge-name">{badge.label}<span className="visually-hidden">{badge.earned ? ", earned" : ", not earned yet"}</span></span>
            </li>
          ))}
        </ul>
      </div>

      {networkBanner}

      <div className="pf-balance">
        <div className="pf-balance-head">
          <span>Wallet balance</span>
          <button type="button" className="pf-icon-button" aria-label={balancesRefreshing ? "Refreshing balances" : "Refresh balances"} disabled={balancesRefreshing}
            onClick={() => void queryClient.invalidateQueries({ queryKey: queryKeys.balances(wallet) })}>
            <RefreshCw size={16} className={balancesRefreshing ? "refresh-action-spinning" : ""} />
          </button>
        </div>
        <div className="pf-token">
          <span className="pf-token-icon">{feeIcon}</span>
          <span className="pf-token-name"><strong>{FEE_TOKEN_SYMBOL}</strong><small>{NETWORK.feeToken.claimable ? "Asset Oracle Test USDC (tUSDC)" : stablecoinName(FEE_TOKEN_SYMBOL, CHAIN_ID)}</small></span>
          <span className="pf-token-amount">
            <strong>{balancesFirstLoad ? <ValueSkeleton /> : fee.error ? "Unavailable" : hide(formatBalance(fee.balance))}</strong>
            {!balancesFirstLoad && !fee.error && <LocalAmount usdt={Number(fee.balance)} />}
          </span>
        </div>
        <div className="pf-token">
          <span className="pf-token-icon"><img src={chain.logo} alt="" width={40} height={40} /></span>
          <span className="pf-token-name"><strong>{chain.nativeSymbol}</strong><small>For gas fees</small></span>
          <span className="pf-token-amount"><strong>{balancesFirstLoad ? <ValueSkeleton /> : gas.error ? "Unavailable" : hide(formatBalance(gas.balance))}</strong></span>
        </div>
        {(fee.error || gas.error) && <p className="pf-error" role="status">{fee.error || gas.error}</p>}
        <div className="pf-balance-actions">
          <button type="button" className="pf-fund-button" onClick={onFund}><ArrowDownUp size={18} /> Add / Withdraw funds</button>
          <button type="button" className="pf-square-button" aria-label="History" onClick={() => onNavigate("History")}><History size={20} /></button>
        </div>
      </div>

      <div className="pf-card pf-pnl">
        <div className="pf-pnl-head">
          <div>
            <span className="pf-label">Profit and loss</span>
            <strong className={series.total > 0.004 ? "pf-pnl-total is-up" : series.total < -0.004 ? "pf-pnl-total is-down" : "pf-pnl-total"}>
              {accountLoading ? <ValueSkeleton /> : hide(signedDollars(series.total))}
            </strong>
          </div>
          <div className="pf-ranges" role="tablist" aria-label="Profit and loss period">
            {PNL_RANGES.map((item) => (
              <button key={item.key} type="button" role="tab" aria-selected={range === item.key} className={range === item.key ? "is-on" : ""} onClick={() => setRange(item.key)}>{item.label}</button>
            ))}
          </div>
        </div>
        <svg className="pf-chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none" role="img"
          aria-label={series.results === 0 ? "No settled results in this period" : `Profit and loss over ${series.results} settled results, ending at ${signedDollars(series.total)}`}>
          <defs><linearGradient id="pf-pnl-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#12D9F5" stopOpacity="0.32" /><stop offset="1" stopColor="#12D9F5" stopOpacity="0" /></linearGradient></defs>
          <line x1="0" x2={CHART_W} y1={chart.zeroY} y2={chart.zeroY} className="pf-chart-zero" />
          <path d={chart.area} fill="url(#pf-pnl-fill)" />
          <path d={chart.line} fill="none" className="pf-chart-line" />
        </svg>
        {series.results === 0 && !accountLoading && <p className="pf-muted">No settled results in this period yet.</p>}
        <div className="pf-stats">
          <div><span className="pf-stat-icon"><BarChart3 size={18} /></span><span><small>Trading volume</small><strong>{hide(trading.volume.toLocaleString("en-US", { maximumFractionDigits: 2 }))} {FEE_TOKEN_SYMBOL}</strong></span></div>
          <div><span className="pf-stat-icon"><Layers size={18} /></span><span><small>Open positions</small><strong>{trading.open}</strong></span></div>
          <div><span className="pf-stat-icon"><Zap size={18} /></span><span><small>Markets played</small><strong>{trading.markets}</strong></span></div>
          <div><span className="pf-stat-icon"><Star size={18} /></span><span><small>Points</small><strong>{points.data ? points.data.allTime.toLocaleString() : "–"}</strong></span></div>
        </div>
      </div>

      <div className="pf-duo">
        <div className="pf-card">
          <span className="pf-label"><Target size={14} aria-hidden="true" /> Win rate</span>
          <strong className="pf-big">{winRate === null ? "–" : `${winRate}%`}</strong>
          <span className="pf-meter" aria-hidden="true"><span style={{ width: `${winRate ?? 0}%` }} /></span>
          <small className="pf-muted">{stats.data ? `${stats.data.wins} right of ${stats.data.settled} settled` : "Loading…"}</small>
        </div>
        <div className="pf-card">
          <span className="pf-label"><Flame size={14} aria-hidden="true" /> Current streak</span>
          <strong className="pf-big">{stats.data?.currentStreak ?? "–"} <span className="pf-streak-unit">in a row</span></strong>
          <span className="pf-streak" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <span key={index} className={index < Math.min(5, stats.data?.currentStreak ?? 0) ? "is-on" : ""} />)}</span>
          <small className="pf-muted">Best: {stats.data?.bestStreak ?? 0} correct calls</small>
        </div>
      </div>

      <button type="button" className="pf-rank" onClick={() => onNavigate("Leaderboard")}>
        <span className="pf-rank-icon"><Trophy size={20} /></span>
        <span className="pf-rank-text">
          <strong>{you ? `You're #${you.rank} this week` : "See this week's leaderboard"}</strong>
          {you ? <small className={`pf-move is-${moveLabel(you.move).tone}`}>{moveText}</small> : <small className="pf-muted">Earn points to get on the board</small>}
        </span>
        <span className="pf-rank-go">Leaderboard <ChevronRight size={16} /></span>
      </button>

      <button type="button" className="pf-share" onClick={sharePnl}><Share2 size={16} /> Share my PNL on X</button>

      <section className="pf-positions" aria-busy={accountLoading}>
        <div className="pf-positions-head">
          <h2>Your positions</h2>
          <button className="pf-icon-button" type="button" aria-label={accountRefreshing ? "Refreshing positions" : "Refresh positions"} disabled={accountRefreshing} onClick={() => void accountQuery.refetch()}>
            <RefreshCw size={15} className={accountRefreshing ? "refresh-action-spinning" : ""} />
          </button>
        </div>
        {positions.length > 0 && (
          <div className="pf-filters">
            <div className="pf-filter-chips" role="group" aria-label="Show positions">
              {(["All", "Open", "Resolved"] as const).map((state) => (
                <button key={state} type="button" className={`pf-chip${filter.state === state ? " is-on" : ""}`} aria-pressed={filter.state === state} onClick={() => setFilter({ ...filter, state })}>{state}</button>
              ))}
            </div>
            <label className="pf-filter-sort">Sort
              <select value={filter.sort} onChange={(event) => setFilter({ ...filter, sort: event.target.value as PositionSort })}>
                <option value="Newest">Newest</option>
                <option value="Value">Value</option>
              </select>
            </label>
            <label className="pf-filter-search"><span className="visually-hidden">Search your positions</span>
              <input type="search" value={filter.query} placeholder="Search your markets" onChange={(event) => setFilter({ ...filter, query: event.target.value })} />
            </label>
            <button type="button" className={`pf-chip${filter.hideSmall ? " is-on" : ""}`} aria-pressed={filter.hideSmall} onClick={() => setFilter({ ...filter, hideSmall: !filter.hideSmall })}>Hide under $1</button>
          </div>
        )}
        {accountLoading ? <MarketGridSkeleton count={2} />
          : accountError ? <div className="empty-state" role="alert"><h3>Positions unavailable</h3><p>{accountError}</p></div>
          : positions.length === 0 ? <div className="empty-state"><h3>No market positions yet</h3><p>Your predictions show here once you place one.</p></div>
          : sortedPositions.length === 0 ? <p className="pf-muted">No positions match these filters.</p>
          : <ul className="pf-position-list">
              {(showAll ? sortedPositions : sortedPositions.slice(0, POSITIONS_SHOWN)).map((position) => {
                const view = describePosition(position);
                const yes = Number(position.yesStake) > 0;
                const no = Number(position.noStake) > 0;
                const stake = Number(position.yesStake || 0) + Number(position.noStake || 0);
                return (
                  <li key={(position.managerAddress ?? "unknown").toLowerCase() + ":" + position.marketId} className="pf-position">
                    <span className="pf-position-q">{position.question}</span>
                    <span className="pf-position-meta">
                      <span>
                        {yes && <b className="is-yes">YES</b>}{yes && no && " "}{no && <b className="is-no">NO</b>}
                        <span className="pf-muted"> · {hide(stake.toLocaleString("en-US", { maximumFractionDigits: 6 }))} {FEE_TOKEN_SYMBOL} · #{position.marketId}</span>
                      </span>
                      {view.profit !== null
                        ? <span className={view.profit > 0 ? "is-up" : view.profit < 0 ? "is-down" : "pf-muted"}>{hide(signedDollars(view.profit))}</span>
                        : <span className="pf-muted">{view.headline}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>}
        {sortedPositions.length > POSITIONS_SHOWN && (
          <button type="button" className="text-action pf-show-all" onClick={() => setShowAll((value) => !value)}>{showAll ? "Show fewer" : `Show all ${sortedPositions.length}`}</button>
        )}
        {filter.hideSmall && filtered.hiddenSmall > 0 && <p className="pf-muted">{filtered.hiddenSmall} position{filtered.hiddenSmall > 1 ? "s" : ""} under $1 hidden.</p>}
        {accountData?.positionsStatus === "PARTIAL_ONCHAIN_POSITIONS" && <p className="pf-error" role="status">Some manager data could not be read. Refresh before relying on this list.</p>}
        <p className="portfolio-disclaimer">Profit and loss is the payout minus your YES/NO stake; a refund returns your stake, so it counts as 0. Claim payouts on the Claims tab. Balances are read from {chain.name}.{NETWORK.isTestnet ? " Testnet tokens may have no monetary value." : ""}</p>
      </section>

      {wallet && <MyOpenOrders address={wallet} positions={positions} onOpenMarket={(marketId) => onOpenMarket?.(marketId)} />}

      {/* Owllet Pay: computers only. On phones the bottom bar's Fund covers it (owner, 22 Dec 2026). */}
      <div className="pf-owllet-desktop"><OwlletFundsBanner /></div>
      <PointsCard address={wallet} />
      {!NETWORK.isTestnet && <ResponsiblePlayPanel address={wallet} />}
    </section>
  );
}
