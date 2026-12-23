import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouteTab } from "../hooks/useRouteTab";
import { MarketGridSkeleton, ValueSkeleton } from "../components/Skeletons";
import { isAddress, type Address } from "viem";
import { CheckCircle2, CircleHelp, Clock3, History, WalletCards, ExternalLink, RefreshCw, Gift, Undo2 } from "lucide-react";
import { useChainId, usePublicClient, useWriteContract } from "wagmi";
import {
  assetOracleMarketManagerAbi,
  feeTokenAbi,
} from "../contracts/assetOracle";
import type { WalletAccountData, WalletHistoryRecord, WalletPositionRecord } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { productionChainById } from "../config/productionChainRegistry";
import { NETWORK } from "../config/network";
import { describePosition } from "../utils/positionStatus";
import { RewardsPausedNotice } from "../components/RewardsPausedNotice";
import "./claimsPage.css";

type AccountPageProps = {
  page: "Claims" | "History";
  walletConnected: boolean;
  address?: string;
  accountData: WalletAccountData | null;
  /** True only for the first load, when there is nothing to show yet. */
  loading: boolean;
  /** True during any load, including quiet background refreshes. */
  refreshing: boolean;
  error: string;
  onConnect: () => void;
  onRetry: () => Promise<void>;
};

const statusLabels: Record<number, string> = {
  // On-chain status 0 stays in place until the bot records the close, even after the closing time
  // has passed, so "Open" would be misleading here. "Awaiting result" is true in both cases.
  0: "Awaiting result",
  1: "Closed",
  2: "Disputed",
  3: "Settled",
  4: "Refundable",
  5: "Cancelled",
  6: "Arbitration",
};

const outcomeLabels: Record<number, string> = {
  0: "Pending",
  1: "YES",
  2: "NO",
  3: "Invalid / refund",
};

function shortHash(hash: string) {
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

function formatTimestamp(value: string | null) {
  if (!value) return "Not settled";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

const CLAIM_SECTION_SLUGS = ["available", "completed"] as const;
const POSITION_SECTION_SLUGS = ["positions", "history"] as const;

function AccountPage({
  page,
  walletConnected,
  address,
  accountData,
  loading,
  refreshing,
  error,
  onConnect,
  onRetry,
}: AccountPageProps) {
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const publicClient = usePublicClient({ chainId: transaction.chainId });
  const { writeContractAsync } = useWriteContract();
  const queryClient = useQueryClient();
  const [busyMarketKey, setBusyMarketKey] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  // Each tab has its own address: /portfolio/history, /claims/completed…
  const sectionSlugs = page === "Claims" ? CLAIM_SECTION_SLUGS : POSITION_SECTION_SLUGS;
  const [sectionSlug, setSectionSlug] = useRouteTab<string>(`account-section:${page}`, sectionSlugs, sectionSlugs[0]);
  const activeAccountSection: "primary" | "secondary" = sectionSlug === sectionSlugs[1] ? "secondary" : "primary";
  const setActiveAccountSection = (section: "primary" | "secondary") => setSectionSlug(section === "primary" ? sectionSlugs[0] : sectionSlugs[1]);

  const isClaims = page === "Claims";
  const history = (accountData?.history ?? []).slice().sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const claimable = (accountData?.claimable ?? []).slice().sort((a, b) => new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime()).filter((item) => {
    // Winning positions alone may claim pool payouts. Cancelled/refundable
    // markets remain eligible for their separate refund path.
    if ([4, 5].includes(item.status)) return Number.parseFloat(item.yesStake) + Number.parseFloat(item.noStake) > 0;
    if (item.status !== 3 || Number.parseFloat(item.claimableAmount) <= 0) return false;
    return (item.outcome === 1 && Number.parseFloat(item.yesStake) > 0) ||
      (item.outcome === 2 && Number.parseFloat(item.noStake) > 0);
  });
  const completedClaims = history.filter((item) => item.type === "Claimed" || item.type === "Refunded");
  // Payouts are automatic (owner, 23 Dec 2026): after a market settles the bot sends every winner's payout, and
  // every refund, straight to the wallet (distributePayouts / distributeRefunds). This page shows what is on its way
  // and what has been paid; claiming by hand is only a fallback for a payout the batch skipped.
  const sumOf = (values: Array<string | null | undefined>) => values.reduce((sum, value) => {
    const number = Number.parseFloat(value ?? "");
    return Number.isFinite(number) ? sum + number : sum;
  }, 0);
  const money = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  const readyTotal = sumOf(claimable.map((item) => item.claimableAmount));
  const paidTotal = sumOf(completedClaims.map((item) => item.amount));

  async function handleClaim(position: WalletPositionRecord) {
    if (!address || !publicClient) {
      setActionError("Verified market manager or wallet connection is unavailable.");
      return;
    }
    if (!transaction.isReady || chainId !== transaction.chainId || accountData?.chainId !== transaction.chainId) {
      setActionError("Switch to the chain that owns this position and refresh account data before claiming.");
      return;
    }
    // Backward-compatible during rollout: old API responses only describe the current manager.
    const managerAddress = position.managerAddress ?? (!transaction.mainnet ? transaction.managerAddress : undefined);
    const allowedManagers = [transaction.managerAddress].filter((value): value is Address => Boolean(value));
    if (!managerAddress || !isAddress(managerAddress) ||
        !allowedManagers.some((value) => value.toLowerCase() === managerAddress.toLowerCase())) {
      setActionError("This position belongs to a retired deployment and cannot be claimed here.");
      return;
    }
    const claimManager = managerAddress as Address;
    const marketKey = `${claimManager.toLowerCase()}:${position.marketId}`;
    setBusyMarketKey(marketKey);
    setActionError("");
    setActionMessage("");
    try {
      // Re-read the original contract immediately before asking the wallet to
      // sign. Never redirect a legacy claim to the newly deployed manager.
      const managerCode = await publicClient.getBytecode({ address: claimManager });
      if (!managerCode || managerCode === "0x") {
        throw new Error("The original market manager has no verified contract code. No transaction was sent.");
      }
      const [market, onchainPosition] = await Promise.all([
        publicClient.readContract({
          address: claimManager,
          abi: assetOracleMarketManagerAbi,
          functionName: "getMarket",
          args: [BigInt(position.marketId)],
        }),
        publicClient.readContract({
          address: claimManager,
          abi: assetOracleMarketManagerAbi,
          functionName: "positions",
          args: [BigInt(position.marketId), address as Address],
        }),
      ]);
      if (Number(market.id) !== position.marketId || Number(market.status) !== position.status) {
        throw new Error("The on-chain market status changed. Refresh account data before claiming.");
      }
      if (onchainPosition[2] || (onchainPosition[0] === 0n && onchainPosition[1] === 0n)) {
        throw new Error("No unclaimed position exists at this manager for this wallet.");
      }
      const currentStatus = Number(market.status);
      const canFinalize = currentStatus === 2 &&
        BigInt(Math.floor(Date.now() / 1000)) >= market.resolvedAt + market.challengePeriod;
      if (![3, 4, 5].includes(currentStatus) && !canFinalize) {
        throw new Error(currentStatus === 2
          ? "The challenge period is still active. This market cannot be finalized yet."
          : "This position is not currently claimable or refundable.");
      }
      const coin = await publicClient.readContract({
        address: claimManager,
        abi: assetOracleMarketManagerAbi,
        functionName: "stablecoins",
        args: [market.stablecoin],
      });
      const tokenAddress = coin[0] as Address;
      const tokenDecimals = Number(coin[1]);
      // A token may be disabled for new stakes after this position was created;
      // that must not disable a user's claim from the original manager.
      if (!isAddress(tokenAddress) || /^0x0{40}$/i.test(tokenAddress) ||
          tokenDecimals !== position.tokenDecimals) {
        throw new Error("The original market's settlement token configuration could not be verified.");
      }
      const verifiedTokenCode = await publicClient.getBytecode({ address: tokenAddress });
      const verifiedDecimals = await publicClient.readContract({
        address: tokenAddress,
        abi: feeTokenAbi,
        functionName: "decimals",
      });
      if (!verifiedTokenCode || verifiedTokenCode === "0x" || Number(verifiedDecimals) !== tokenDecimals) {
        throw new Error("The original settlement token contract could not be verified. No transaction was sent.");
      }

      if (canFinalize) {
        setActionMessage("Challenge period ended. Confirm market finalization in your wallet…");
        const finalizeHash = await writeContractAsync({
          address: claimManager,
          abi: assetOracleMarketManagerAbi,
          functionName: "finalizeMarket",
          args: [BigInt(position.marketId)],
          chainId: transaction.chainId,
        });
        const finalizeReceipt = await publicClient.waitForTransactionReceipt({ hash: finalizeHash });
        if (finalizeReceipt.status !== "success") throw new Error("Market finalization failed on-chain.");
        setActionMessage("Market finalized. Confirm the claim transaction in your wallet…");
      } else {
        setActionMessage("Transaction submitted. Waiting for network confirmation…");
      }
      const functionName = currentStatus === 4 || currentStatus === 5 ? "refundCancelled" : "claim";
      const hash = await writeContractAsync({
        address: claimManager,
        abi: assetOracleMarketManagerAbi,
        functionName,
        args: [BigInt(position.marketId)],
        chainId: transaction.chainId,
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The claim transaction failed on-chain.");
      setActionMessage("Claim/refund confirmed. Updating your account records…");
      void queryClient.invalidateQueries({ queryKey: ["balances"] });
      await onRetry();
    } catch (err) {
      setActionError(friendlyError(err, "Unable to submit claim."));
    } finally {
      setBusyMarketKey(null);
    }
  }

  function renderHistoryRow(item: WalletHistoryRecord) {
    const label = item.type === "Staked" ? "Prediction placed"
      : item.type === "Claimed" ? "Claim paid"
      : item.type === "Refunded" ? "Refund paid"
      : "Market settled";
    return (
      <article className="account-summary-card" key={item.transactionHash + item.type + item.marketId}>
        <span>{label} · Market #{item.marketId}</span>
        {item.managerAddress && <small>Manager: {item.managerAddress.slice(0, 8)}…{item.managerAddress.slice(-6)}</small>}
        <strong>{item.amount ? `Amount: ${item.amount}` : item.outcome !== null ? outcomeLabels[item.outcome] ?? "Outcome recorded" : "On-chain event"}</strong>
        <small>{formatTimestamp(item.timestamp)}</small>
        <a href={`${productionChainById(accountData?.chainId ?? transaction.chainId)?.explorerUrl ?? NETWORK.explorerUrl}/tx/${item.transactionHash}`} target="_blank" rel="noreferrer">
          {shortHash(item.transactionHash)} <ExternalLink size={13} />
        </a>
      </article>
    );
  }

  return (
    <section className="page-section account-page">
      {isClaims ? (
        <div className="claims-hero">
          <div className="claims-hero-top">
            <span className="claims-hero-icon" aria-hidden="true"><WalletCards size={22} /></span>
            <div className="claims-hero-title">
              <span className="eyebrow">PAID AUTOMATICALLY</span>
              <h1>Claims</h1>
            </div>
            {walletConnected && (
              <button className="claims-refresh" type="button" onClick={() => { void onRetry(); }} disabled={refreshing} aria-label={refreshing ? "Refreshing your payouts" : "Refresh your payouts"} title="Refresh">
                <RefreshCw size={17} className={refreshing ? "refresh-action-spinning" : ""} />
              </button>
            )}
          </div>
          <p className="claims-hero-note">There's nothing to claim by hand. When a market settles, winnings and refunds are sent to your wallet automatically.</p>
          <div className="claims-hero-figures">
            <div className="claims-figure">
              <span>On the way</span>
              <strong>{!walletConnected ? "—" : loading ? <ValueSkeleton /> : money(readyTotal)}</strong>
              <small>{!walletConnected ? "Connect your wallet" : loading ? "Loading…" : `${claimable.length} ${claimable.length === 1 ? "payout" : "payouts"} being sent`}</small>
            </div>
            <div className="claims-figure">
              <span>Paid to you</span>
              <strong>{!walletConnected ? "—" : loading ? <ValueSkeleton /> : money(paidTotal)}</strong>
              <small>{!walletConnected ? "Connect your wallet" : loading ? "Loading…" : `${completedClaims.length} ${completedClaims.length === 1 ? "payout" : "payouts"} so far`}</small>
            </div>
          </div>
          {walletConnected && refreshing && !loading && <p className="claims-hero-refreshing" role="status">Refreshing…</p>}
          {walletConnected && <RewardsPausedNotice address={address} />}
        </div>
      ) : (
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR RECORDS</span>
            <h1>{page}</h1>
            <p>Every stake, claim and refund transaction recorded for your wallet.</p>
          </div>
          <div className="account-page-icon"><History size={25} /></div>
        </div>
      )}

      {!walletConnected ? (
        <div className="account-empty-state">
          <CircleHelp size={25} />
          <h2>Sign in to continue</h2>
          <p>Connect the wallet used to place predictions to load its verified account records.</p>
          <button className="primary-button" type="button" onClick={onConnect}>Connect wallet</button>
        </div>
      ) : (
        <>
          {!isClaims && <div className="proposal-actions">
            <button className="primary-button refresh-action-button" type="button" onClick={() => { void onRetry(); }} disabled={refreshing}>
              <RefreshCw size={16} className={refreshing ? "refresh-action-spinning" : ""} /> {refreshing ? "Refreshing account data…" : "Refresh account data"}
            </button>
          </div>}

          {error && !accountData && <div className="empty-state" role="alert"><h3>Account data unavailable</h3><p>{error}</p></div>}
          {error && accountData && <p className="wallet-message" role="status">Showing your last loaded records. The latest refresh failed: {error}</p>}
          {loading && <MarketGridSkeleton count={2} />}
          {accountData?.positionsStatus === "PARTIAL_ONCHAIN_POSITIONS" && <div className="empty-state" role="alert"><h3>Some manager data is unavailable</h3><p>At least one configured manager could not be read. Do not assume the list is complete; refresh and retry before taking action.</p></div>}
          {actionMessage && <p className="wallet-message" role="status">{actionMessage}</p>}
          {actionError && <p className="wallet-message" role="alert">{actionError}</p>}

          {isClaims && <div className="claims-tabs" role="tablist" aria-label="Claims sections">
            <button type="button" role="tab" aria-selected={activeAccountSection === "primary"} className={activeAccountSection === "primary" ? "is-on" : ""} onClick={() => setActiveAccountSection("primary")}>On the way <span className="claims-tab-count">{claimable.length}</span></button>
            <button type="button" role="tab" aria-selected={activeAccountSection === "secondary"} className={activeAccountSection === "secondary" ? "is-on" : ""} onClick={() => setActiveAccountSection("secondary")}>Paid <span className="claims-tab-count">{completedClaims.length}</span></button>
          </div>}
          {isClaims ? (
            <section className="claims-section">
              {activeAccountSection === "primary" && <>
              {claimable.length === 0 && !loading ? (
                <div className="claims-empty">
                  <span className="claims-empty-icon" aria-hidden="true"><Gift size={24} /></span>
                  <h2>Nothing on the way right now</h2>
                  <p>When a market you won settles, or a market you joined is cancelled, its payout shows here until it reaches your wallet. You don't need to do anything.</p>
                </div>
              ) : (
                <div className="claims-list">
                  {claimable.map((item) => {
                    const itemManagerAddress = item.managerAddress ?? "unknown";
                    const itemKey = `${itemManagerAddress.toLowerCase()}:${item.marketId}`;
                    const view = describePosition(item);
                    const isRefund = view.phase === "refund";
                    const canClaim = item.status === 4 || item.status === 5 || (item.status === 3 && Number.parseFloat(item.claimableAmount) > 0 &&
                      ((item.outcome === 1 && Number.parseFloat(item.yesStake) > 0) || (item.outcome === 2 && Number.parseFloat(item.noStake) > 0)));
                    return (
                    <article className="claim-card" key={itemKey}>
                      <div className="claim-card-head">
                        <span className={`claim-pill ${isRefund ? "is-refund" : "is-win"}`}>{isRefund ? <Undo2 size={13} /> : <CheckCircle2 size={13} />}{isRefund ? "Refund" : "Winnings"}</span>
                        <span className="claim-market-id">Market #{item.marketId}{!isRefund && statusLabels[item.status] && item.status !== 3 ? ` · ${statusLabels[item.status]}` : ""}</span>
                      </div>
                      <h3>{item.question}</h3>
                      <div className="claim-amount">
                        <span>You receive</span>
                        <strong>{item.claimableAmount}</strong>
                      </div>
                      <dl className="claim-facts">
                        <div><dt>YES stake</dt><dd>{item.yesStake}</dd></div>
                        <div><dt>NO stake</dt><dd>{item.noStake}</dd></div>
                        <div><dt>Result</dt><dd>{view.outcomeLabel}</dd></div>
                      </dl>
                      <p className="claim-status"><Clock3 size={14} aria-hidden="true" /> Being sent to your wallet automatically</p>
                      {canClaim && (
                        <div className="claim-fallback">
                          <span>Still not in your wallet after a while?</span>
                          <button className="text-action" type="button" disabled={busyMarketKey !== null} onClick={() => void handleClaim(item)}>
                            {busyMarketKey === itemKey ? "Confirming in your wallet…" : "Collect it yourself"}
                          </button>
                        </div>
                      )}
                    </article>
                    );
                  })}
                </div>
              )}
              </>}
              {activeAccountSection === "secondary" && <>
              {completedClaims.length === 0 ? (
                <div className="claims-empty">
                  <span className="claims-empty-icon" aria-hidden="true"><CheckCircle2 size={24} /></span>
                  <h2>No payouts yet</h2>
                  <p>Winnings and refunds sent to your wallet show up here, each with a link to its transaction.</p>
                </div>
              ) : (
                <ul className="claims-paid-list">
                  {completedClaims.map((item) => (
                    <li className="claims-paid-row" key={item.transactionHash + item.type + item.marketId}>
                      <span className={`claims-paid-icon ${item.type === "Refunded" ? "is-refund" : "is-win"}`} aria-hidden="true">{item.type === "Refunded" ? <Undo2 size={16} /> : <CheckCircle2 size={16} />}</span>
                      <span className="claims-paid-what">
                        <strong>{item.type === "Refunded" ? "Refund paid" : "Winnings paid"}</strong>
                        <small>Market #{item.marketId} · {formatTimestamp(item.timestamp)}</small>
                      </span>
                      <span className="claims-paid-right">
                        <strong>{item.amount ?? "—"}</strong>
                        <a href={`${productionChainById(accountData?.chainId ?? transaction.chainId)?.explorerUrl ?? NETWORK.explorerUrl}/tx/${item.transactionHash}`} target="_blank" rel="noreferrer" aria-label="View transaction">
                          {shortHash(item.transactionHash)} <ExternalLink size={12} />
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              </>}
            </section>
          ) : (
            <section className="account-record-section">
              {<>
              <h2>Transaction history</h2>
              {accountData?.historyStatus !== "VERIFIED_ONCHAIN_EVENT_INDEX" ? (
                <div className="empty-state"><h3>Transaction index unavailable</h3><p>Your current positions are read directly from the verified chain, but a complete transaction timeline requires the backend event indexer to be enabled and caught up.</p></div>
              ) : history.length === 0 ? <p>No indexed transactions found for this wallet.</p> : <div className="account-summary-grid">{history.map(renderHistoryRow)}</div>}
              </>}
            </section>
          )}
        </>
      )}
    </section>
  );
}

export default AccountPage;
