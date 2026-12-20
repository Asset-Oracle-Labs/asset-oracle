import { useState } from "react";
import { TestUsdcClaim } from "./TestUsdcClaim";
import { OwlletFundsBanner } from "./OwlletPay";
import "../portfolioTokenCards.css";
import { NetworkStatusPill } from "./NetworkStatusLine";

import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import PointsCard from "./PointsCard";
import ResponsiblePlayPanel from "./ResponsiblePlayPanel";
import { useQueryClient } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import {
  RefreshCw,
  WalletCards,
  ExternalLink,
} from "lucide-react";
import { NETWORK } from "../config/network";
import { useActiveChainProfile } from "../config/activeChain";
import { queryKeys, useTokenBalances, useWalletAccount } from "../data/queries";
import { friendlyError } from "../utils/friendlyError";
import { MarketGridSkeleton, ValueSkeleton } from "./Skeletons";
import { useRouteTab } from "../hooks/useRouteTab";
import LocalAmount from "./LocalAmount";
import { useFitCards } from "../hooks/useFitCards";
import { useMaskedAmount } from "../settings/SettingsContext";
import { stablecoinName } from "../utils/bridgedStablecoin";

const PORTFOLIO_SECTIONS = ["balance", "positions"] as const;

type PortfolioProps = {
  address?: Address;
  onConnect: () => void;
  networkState: "disconnected" | "detecting" | "correct" | "wrong";
  onSwitchNetwork: (chainId?: number) => Promise<boolean>;
};

type PortfolioData = {
  balance: string;
  loading: boolean;
  error: string;
};


function formatBalance(value: string): string {
  const number = Number(value);

  if (!Number.isFinite(number)) return value;
  if (number === 0) return "0";
  if (number < 0.000001) return "< 0.000001";

  return number.toLocaleString(undefined, {
    maximumFractionDigits: 6,
  });
}

const USDT_LOGO_URL = "https://assets.coingecko.com/coins/images/325/small/Tether.png";

export default function Portfolio({
  address,
  onConnect,
  networkState,
  onSwitchNetwork,
}: PortfolioProps) {
  const hide = useMaskedAmount();
  // Mainnet: the chain the wallet is on (Asset Chain, BNB Smart Chain or Base), with that chain's USDT and explorer.
  const chain = useActiveChainProfile();
  const CHAIN_ID = chain.chainId;
  const EXPLORER = chain.explorerUrl;
  const FEE_TOKEN_SYMBOL = chain.feeToken.symbol;
  const FEE_TOKEN_ADDRESS: Address = chain.feeToken.address;
  useFitCards();
  const queryClient = useQueryClient();
  const [usdtLogoFailed, setUsdtLogoFailed] = useState(false);
  // Each section has its own address: /portfolio/balance and /portfolio/positions.
  const [activePortfolioSection, setActivePortfolioSection] = useRouteTab("portfolio-section", PORTFOLIO_SECTIONS, "balance");
  // Balances refresh every 15 seconds in the background; the last value stays on screen meanwhile.
  const balancesQuery = useTokenBalances(address && isAddress(address) ? address : undefined);
  const balancesFirstLoad = balancesQuery.data === undefined && !balancesQuery.isError;
  const balancesError = balancesQuery.data === undefined && balancesQuery.isError
    ? friendlyError(balancesQuery.error, "Balance unavailable.")
    : "";
  const data: PortfolioData = {
    balance: balancesQuery.data?.fee.balance ?? "",
    loading: balancesFirstLoad,
    error: balancesError || balancesQuery.data?.fee.error || "",
  };
  const rwaData: PortfolioData = {
    balance: balancesQuery.data?.rwa.balance ?? "",
    loading: balancesFirstLoad,
    error: balancesError || balancesQuery.data?.rwa.error || "",
  };
  const balancesRefreshing = balancesQuery.isFetching;

  // Positions are shared with Claims and History, so opening any of them fills the others.
  const accountQuery = useWalletAccount(address, activePortfolioSection === "positions");
  const accountData = accountQuery.data ?? null;
  const accountLoading = accountQuery.data === undefined && accountQuery.fetchStatus === "fetching";
  const accountRefreshing = accountQuery.isFetching;
  const accountError = accountQuery.isError && !accountQuery.data
    ? friendlyError(accountQuery.error, "Unable to load your market positions.")
    : "";

  return (
    <section className="page-section account-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR ASSETS</span>
          <h1>Your portfolio</h1>
          <p>
            View your {FEE_TOKEN_SYMBOL} and {chain.nativeSymbol} {NETWORK.isTestnet ? "testnet " : ""}balances on {NETWORK.isTestnet ? "Asset Chain" : chain.name}.
          </p>
        </div>
        <div className="account-page-icon">
          <WalletCards size={25} />
        </div>
      </div>

      <div className="portfolio-network-banner">
        <span className="network-dot" />
        <div>
          <strong>{chain.name}</strong>
          <p>Chain ID: {CHAIN_ID}</p>
        </div>
        <NetworkStatusPill networkState={networkState} onSwitch={onSwitchNetwork} />
        <a
          href={EXPLORER}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${chain.name} explorer`}
        >
          <ExternalLink size={17} />
        </a>
      </div>

      {!address ? (
        <div className="account-empty-state">
          <div className="account-empty-icon">
            <WalletCards size={25} />
          </div>
          <h2>Sign in to continue</h2>
          <p>
            Sign in to view your {FEE_TOKEN_SYMBOL} and {chain.nativeSymbol} balances.
          </p>
          <button
            className="primary-button"
            type="button"
            onClick={onConnect}
          >
            Connect wallet
          </button>
        </div>
      ) : (
        <>
          <div className="portfolio-wallet-card">
            <span>Connected wallet</span>
            <strong>
              {address.slice(0, 10)}...{address.slice(-8)}
            </strong>
          </div>

          <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Portfolio sections">
            <button type="button" className={activePortfolioSection === "balance" ? "active" : ""} aria-pressed={activePortfolioSection === "balance"} onClick={() => setActivePortfolioSection("balance")}>Token balance</button>
            <button type="button" className={activePortfolioSection === "positions" ? "active" : ""} aria-pressed={activePortfolioSection === "positions"} onClick={() => setActivePortfolioSection("positions")}>Market positions</button>
          </ResponsiveSectionTabs>
          {activePortfolioSection === "balance" && <>
          <TestUsdcClaim />
          <div className="portfolio-token-heading">
            <div>
              <h2>Token balance</h2>
              <p>Read directly from the token contract.</p>
            </div>
            <button
              className="refresh-action-button portfolio-refresh-button"
              type="button"
              onClick={() => { if (address) void queryClient.invalidateQueries({ queryKey: queryKeys.balances(address) }); }}
              disabled={balancesRefreshing}
            >
              <RefreshCw
                size={16}
                className={balancesRefreshing ? "refresh-action-spinning" : ""}
              />
              {balancesRefreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="portfolio-token-list">
            <article className="portfolio-token-card" aria-busy={data.loading}>
              <div className="portfolio-token-identity">
             
{FEE_TOKEN_SYMBOL === "USDC" ? (
<div className="portfolio-token-icon portfolio-token-usdc">
  <svg
    viewBox="0 0 48 48"
    width="42"
    height="42"
    role="img"
    aria-label="USDC logo"
  >
    <circle cx="24" cy="24" r="24" fill="#2775CA" />
    <g
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path d="M17 10.5c-4 3.2-6.2 8-6.2 13.5s2.2 10.3 6.2 13.5" />
      <path d="M31 10.5c4 3.2 6.2 8 6.2 13.5s-2.2 10.3-6.2 13.5" />
    </g>
    <path
      d="M28.5 17.8c-1.1-1-2.7-1.5-4.6-1.5-3.2 0-5.2 1.5-5.2 3.9 0 2.3 1.8 3.3 5.1 4l1.5.3c2.2.5 3.2 1.1 3.2 2.4 0 1.4-1.5 2.3-3.9 2.3-2 0-3.8-.7-5-2"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M24 13.5v21"
      stroke="#FFFFFF"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  </svg>
</div>
) : FEE_TOKEN_SYMBOL === "USDT" && !usdtLogoFailed ? (
<div className="portfolio-token-icon">
  {/* Tether's coin image from CoinGecko, the same source as the market logos; the plain badge is the fallback. */}
  <img src={USDT_LOGO_URL} width={42} height={42} alt="USDT logo" style={{ borderRadius: "50%" }} onError={() => setUsdtLogoFailed(true)} />
</div>
) : (
<div className="portfolio-token-icon" aria-hidden="true">
  <svg viewBox="0 0 48 48" width="42" height="42">
    <circle cx="24" cy="24" r="24" fill="#1F2A37" />
    <text x="24" y="29" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFFFFF">{FEE_TOKEN_SYMBOL}</text>
  </svg>
</div>
)}

                <div>
                  <strong>{FEE_TOKEN_SYMBOL}</strong>
                  <p>{NETWORK.feeToken.claimable ? "Asset Oracle Test USDC (tUSDC)" : stablecoinName(FEE_TOKEN_SYMBOL, CHAIN_ID)}</p>
                </div>
              </div>

              <div className="portfolio-token-balance">
                <span>Balance</span>
                <strong>
                  {data.loading
                    ? <ValueSkeleton />
                    : data.error
                      ? "Unavailable"
                      : hide(formatBalance(data.balance))}
                </strong>
                {!data.loading && !data.error && <small>{FEE_TOKEN_SYMBOL}<LocalAmount usdt={Number(data.balance)} /></small>}
              </div>

              {data.error && (
                <p className="portfolio-token-error" role="status">
                  {data.error}
                </p>
              )}

              <a
                className="portfolio-token-link"
                href={`${EXPLORER}/address/${FEE_TOKEN_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View contract <ExternalLink size={14} />
              </a>
            </article>

            <article className="portfolio-token-card portfolio-token-card-rwa" aria-busy={rwaData.loading}>
              <div className="portfolio-token-identity">
                <div className="portfolio-token-icon portfolio-token-rwa">
                  <img src={chain.logo} alt={`${chain.nativeSymbol} token logo`} width="42" height="42" />
                </div>
                <div>
                  <strong>{chain.nativeSymbol}</strong>
                  <p>Available Gas Fee</p>
                </div>
              </div>
              <div className="portfolio-token-balance">
                <span>Wallet balance</span>
                <strong>
                  {rwaData.loading ? <ValueSkeleton /> : rwaData.error ? "Unavailable" : hide(formatBalance(rwaData.balance))}
                </strong>
                {!rwaData.loading && !rwaData.error && <small>{chain.nativeSymbol}</small>}
              </div>
              {rwaData.error && (
                <p className="portfolio-token-error" role="status">{rwaData.error}</p>
              )}
              <a className="portfolio-token-link" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noopener noreferrer">View wallet <ExternalLink size={14} /></a>
            </article>
          </div>

          {/* Owllet Pay banner straight after the balances; its button opens Add money / Cash out (shows only when Owllet is set up). */}
          <OwlletFundsBanner />
          </>}
          {activePortfolioSection === "positions" && <>
          <section className="account-record-section portfolio-positions-section" aria-busy={accountLoading}>
            <div className="section-heading">
              <div><h2>Your market positions</h2><p>Stakes, settlement outcomes, and payout status for this wallet.</p></div>
              <button className="refresh-action-button portfolio-refresh-button" type="button" disabled={accountRefreshing} onClick={() => void accountQuery.refetch()}><RefreshCw size={15} className={accountRefreshing ? "refresh-action-spinning" : ""} /> {accountRefreshing ? "Refreshing..." : "Refresh"}</button>
            </div>
            {accountLoading ? <MarketGridSkeleton count={2} />
              : accountError ? <div className="empty-state" role="alert"><h3>Positions unavailable</h3><p>{accountError}</p></div>
              : !accountData || accountData.positions.length === 0 ? <div className="empty-state"><h3>No market positions found</h3><p>Predictions placed by this wallet will appear here once found by the account data service.</p></div>
              : <div className="market-grid">{accountData.positions.slice().sort((a, b) => new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime() || b.marketId - a.marketId).map((position) => {
                  const stake = Number(position.yesStake || 0) + Number(position.noStake || 0);
                  const payout = Number(position.claimableAmount || 0);
                  const settled = [3, 4, 5].includes(position.status);
                  const profit = payout - stake;
                  const outcome = position.outcome === 1 ? "YES" : position.outcome === 2 ? "NO" : position.outcome === 3 ? "INVALID / REFUND" : "Pending";
                  return <article className="market-card" key={(position.managerAddress ?? "unknown").toLowerCase() + ":" + position.marketId}>
                    {/* Status 0 stays on-chain until the bot records the close, so "Open" would be wrong for a market past its closing time. */}
                    <span className="market-category">Market #{position.marketId} · {settled ? "Settled" : position.status === 0 ? "Awaiting result" : "In progress"}</span>
                    <h3>{position.question}</h3>
                    <div className="market-meta"><span>YES stake</span><span>{position.yesStake}</span></div>
                    <div className="market-meta"><span>NO stake</span><span>{position.noStake}</span></div>
                    <div className="market-meta"><span>Final outcome</span><span>{outcome}</span></div>
                    <div className="market-meta"><span>Total payout available</span><strong>{settled ? position.claimableAmount : "Pending settlement"}</strong></div>
                    {settled && <div className="market-meta"><span>Net profit / loss*</span><strong>{profit.toLocaleString(undefined, {maximumFractionDigits: 6})}</strong></div>}
                    <div className="market-meta"><span>Claim status</span><span>{position.claimed ? "Claimed" : settled && payout > 0 ? "Claim available — open Claims" : settled ? "No payout available" : "Not settled"}</span></div>
                  </article>;
                })}</div>}
            {accountData?.positionsStatus === "PARTIAL_ONCHAIN_POSITIONS" && <p className="portfolio-token-error" role="status">Some manager data could not be read. Refresh before relying on this list.</p>}
            <p className="portfolio-disclaimer">*Profit/loss is shown as available payout minus recorded YES/NO stake. Token amounts follow the original market's settlement token units.{NETWORK.isTestnet ? " Testnet tokens may have no monetary value." : ""}</p>
          </section>

          </>}
          <p className="portfolio-disclaimer">
            Balance is read from {chain.name}.{NETWORK.isTestnet ? " Testnet tokens may have no monetary value." : ""}
          </p>
          {/* Points and Responsible play live on the Overview tab only (not Claims or History). */}
          {address && isAddress(address) && <PointsCard address={address} />}
          {address && isAddress(address) && <ResponsiblePlayPanel address={address} />}
        </>
      )}
    </section>
  );
}
