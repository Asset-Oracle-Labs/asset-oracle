import { useEffect, useState } from "react";
import ReclaimProposalFee from "../components/ReclaimProposalFee";
import ResponsiveSectionTabs from "../components/ResponsiveSectionTabs";
import { MarketGridSkeleton } from "../components/Skeletons";
import { CHANGES_WINDOW_MINUTES, type StoredMarketProposal, type WalletRoleResponse } from "../markets/marketApi";
import { categoryLabel, formatDate } from "../utils/format";
import { NETWORK } from "../config/network";
import { useRouteTab } from "../hooks/useRouteTab";

const PROPOSAL_SECTIONS = ["propose", "submissions", "permissions"] as const;

type MyProposalsPageProps = {
  /** Opens the proposal form ("Propose a market" moved here from Markets, 6 Dec 2026). */
  onPropose: () => void;
  /** "Proposal submitted…" after sending one, shown above the form button. */
  proposalMessage?: string;
  walletConnected: boolean;
  proposals: StoredMarketProposal[];
  loading: boolean;
  loaded: boolean;
  error: string;
  /** The free server is waking up and the request is being retried. */
  serverWaking?: boolean;
  /** This browser holds a sign-in for the wallet, so the list can load without a signature. */
  hasSession?: boolean;
  onConnect: () => void;
  onLoad: () => void;
  onEdit: (proposal: StoredMarketProposal) => void;
  walletRole: WalletRoleResponse | null;
  roleError: string;
  onchainValidatorStatus: boolean | null;
  onchainValidatorRosterConfigured: boolean | null;
};

const STATUS_LABELS: Record<StoredMarketProposal["status"], string> = {
  PENDING_APPROVAL: "PENDING APPROVAL",
  CHANGES_REQUESTED: "CHANGES REQUESTED",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
};

/** Milliseconds left for the proposer to resubmit, or 0 when the time has passed. */
function changesTimeLeftMs(proposal: StoredMarketProposal, now: number): number {
  if (proposal.status !== "CHANGES_REQUESTED" || !proposal.changesRequestedAt) return 0;
  const started = Date.parse(proposal.changesRequestedAt);
  if (Number.isNaN(started)) return 0;
  return Math.max(0, started + CHANGES_WINDOW_MINUTES * 60_000 - now);
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function MyProposalsPage({
  walletConnected,
  proposals,
  loading,
  loaded,
  error,
  serverWaking = false,
  hasSession = true,
  onPropose,
  proposalMessage = "",
  onConnect,
  onLoad,
  onEdit,
  walletRole,
  roleError,
  onchainValidatorStatus,
  onchainValidatorRosterConfigured,
}: MyProposalsPageProps) {
  // Each section has its own address: /my-proposals/propose, /my-proposals/submissions and /my-proposals/permissions.
  const [activeProposalsSection, setActiveProposalsSection] = useRouteTab("proposals-section", PROPOSAL_SECTIONS, "propose");
  const [now, setNow] = useState(() => Date.now());
  const hasOpenChangeRequest = proposals.some((proposal) => changesTimeLeftMs(proposal, now) > 0);
  const canCreateFree = Boolean(walletRole?.permissions.createMarketProposal);
  // Regional creators also propose for free, but cannot edit: the bot decides their proposals.
  const noFee = canCreateFree || Boolean(walletRole?.permissions.createRegionalProposal);

  useEffect(() => {
    if (!hasOpenChangeRequest) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasOpenChangeRequest]);

  return (
    <section className="page-section account-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR SUBMISSIONS</span>
          <h1>My Proposals</h1>
          <p>Track the review status of your market proposals.</p>
        </div>
      </div>

      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="My proposals sections">
        <button type="button" className={activeProposalsSection === "propose" ? "active" : ""} aria-pressed={activeProposalsSection === "propose"} onClick={() => setActiveProposalsSection("propose")}>Propose a market</button>
        <button type="button" className={activeProposalsSection === "submissions" ? "active" : ""} aria-pressed={activeProposalsSection === "submissions"} onClick={() => setActiveProposalsSection("submissions")}>My submissions</button>
        <button type="button" className={activeProposalsSection === "permissions" ? "active" : ""} aria-pressed={activeProposalsSection === "permissions"} onClick={() => setActiveProposalsSection("permissions")}>Wallet permissions</button>
      </ResponsiveSectionTabs>
      {activeProposalsSection === "propose" ? (
        <>
        {proposalMessage && (
          <div className="empty-state" role="status">
            <h3>Proposal received</h3>
            <p>{proposalMessage}</p>
            <p>Your proposal is awaiting review. Submission does not guarantee approval or publication.</p>
            {walletConnected && <button className="text-action" type="button" onClick={() => setActiveProposalsSection("submissions")}>Track my proposal →</button>}
          </div>
        )}
        <section className="empty-state market-propose-section"><h2>Propose a market</h2><p>Submit a new market question with clear resolution rules and a verifiable evidence source. Your proposal must be reviewed before it can be published.</p><button className="primary-button" type="button" onClick={onPropose}>Open proposal form</button></section>
        </>
      ) : !walletConnected ? (
        <div className="empty-state">
          <h3>Sign in to continue</h3>
          <p>
            Connect the wallet you used to submit your proposals.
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
          {activeProposalsSection === "permissions" && <>
          <div className="account-summary-grid">
            <article className="account-summary-card">
              <span>Wallet role</span>
              <strong>{walletRole
                ? walletRole.humanValidator
                  ? (walletRole.isOwner ? "OWNER · HUMAN VALIDATOR 1" : `HUMAN VALIDATOR ${walletRole.validatorNumber}`)
                  : walletRole.role.replace(/_/g, " ")
                : "Not verified"}</strong>
            </article>
            <article className="account-summary-card">
              <span>Proposal review</span>
              <strong>
                {walletRole?.isOwner || walletRole?.role === "MARKET_CREATOR" || walletRole?.permissions.approveOrRejectProposals
                  ? "Can approve, reject or request changes"
                  : "Owner or market creator approval required"}
              </strong>
            </article>
            <article className="account-summary-card">
              <span>On-chain validator status</span>
              <strong>
                {onchainValidatorRosterConfigured === false
                  ? "Roster not configured"
                  : onchainValidatorStatus === true && onchainValidatorRosterConfigured === true
                    ? "Authorized on active contract"
                    : onchainValidatorStatus === false
                      ? "Not authorized on active contract"
                      : "Checking active contract"}
              </strong>
            </article>
          </div>

          </>}
          {activeProposalsSection === "submissions" && <>
          <div className="proposal-actions">
            <button
              className="primary-button"
              type="button"
              onClick={onLoad}
              disabled={loading}
            >
              {loading ? "Loading…" : loaded ? "Refresh my proposals" : hasSession ? "Load my proposals" : "Sign in to see my proposals"}
            </button>
          </div>

          {walletRole && (
            <p className="wallet-message" role="status">
              {walletRole.humanValidator
                ? `Human validator ${walletRole.validatorNumber} recognized by the backend. ${onchainValidatorStatus === true && onchainValidatorRosterConfigured === true ? "The active contract confirms this wallet is authorized." : onchainValidatorStatus === false || onchainValidatorRosterConfigured === false ? "The active contract does not currently confirm this validator; settlement voting remains unavailable." : "Checking the active contract before confirming settlement-voting access."}`
                : walletRole.isOwner
                  ? "Owner permissions: review, approve, reject and request changes on proposals, and publish approved markets."
                  : walletRole.role === "MARKET_CREATOR"
                    ? "Market creator permissions: submit proposals, and approve, reject or request changes on other people's proposals. Publishing is owner-only."
                    : "Standard wallet: submit proposals and track your own submissions. Approval and rejection are done by the owner or a market creator."}
            </p>
          )}

          {serverWaking && (
            <p className="wallet-message" role="status">Waking up the server… This can take up to a minute. Your proposals will appear by themselves.</p>
          )}
          {!loading && !loaded && !error && !hasSession && (
            <div className="empty-state proposal-feedback">
              <h3>Sign in to see your proposals</h3>
              <p>Sign once with your wallet (no transaction, no fee). This browser then remembers you for up to a week.</p>
            </div>
          )}

          {loading ? (
            <MarketGridSkeleton count={3} />
          ) : (
            <>
              {roleError && !serverWaking && (
                <div className="empty-state proposal-feedback" role="alert">
                  <h3>Unable to verify wallet role</h3>
                  <p>{roleError}</p>
                </div>
              )}

              {error && (
                <div className="empty-state proposal-feedback" role="alert">
                  <h3>Unable to load proposals</h3>
                  <p>{error}</p>
                </div>
              )}

              {loaded && proposals.length === 0 && !error && (
                <div className="empty-state proposal-feedback">
                  <h3>No proposals found</h3>
                  <p>No submissions were found for this wallet.</p>
                </div>
              )}
            </>
          )}

          {!loading && !error && loaded && proposals.length > 0 ? (
          <div className="market-grid my-proposal-grid">
            {proposals.map((proposal) => {
              const unpublished = !proposal.onchainMarketId && !proposal.onchainTxHash;
              const awaitingChanges = proposal.status === "CHANGES_REQUESTED";
              const timeLeft = changesTimeLeftMs(proposal, now);
              const changeWindowOpen = awaitingChanges && timeLeft > 0;
              // People who pay to propose can edit only when a reviewer asked for changes, and only inside the time window.
              // Market makers and the owner keep the normal edit option for their own free proposals.
              const canEdit = unpublished && (awaitingChanges ? changeWindowOpen : canCreateFree && proposal.status !== "REJECTED");
              return (
              <article className="market-card" key={proposal.id}>
                <div className="market-card-top">
                  <span className="market-category">
                    {categoryLabel(proposal.category)}
                  </span>
                  <span className={`market-status proposal-status proposal-status-${proposal.status.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                    {STATUS_LABELS[proposal.status] ?? proposal.status.replace(/_/g, " ")}
                  </span>
                </div>

                {awaitingChanges && (
                  <div className="proposal-review-note" role="status">
                    <strong>A reviewer asked for changes</strong>
                    {proposal.reviewNote && <p>{proposal.reviewNote}</p>}
                    {changeWindowOpen ? (
                      <p>
                        Edit and resubmit within <strong>{formatCountdown(timeLeft)}</strong>. If you do not, this proposal closes
                        {noFee ? "." : ` and your 10 ${NETWORK.feeToken.symbol} fee is refunded to your wallet.`}
                      </p>
                    ) : (
                      <p>The time to make changes has passed. This proposal is closed{noFee ? "." : " and your fee is being refunded to your wallet."}</p>
                    )}
                  </div>
                )}

                {proposal.status === "REJECTED" && (
                  <div className="proposal-review-note" role="status">
                    <strong>Rejected</strong>
                    {proposal.reviewNote ? <p>{proposal.reviewNote}</p> : <p>No reason was added by the reviewer.</p>}
                    {!noFee && <p>Any proposal fee you paid is refunded to your wallet. You can submit a new proposal at any time.</p>}
                  </div>
                )}

                {canEdit && (
                  <div className="proposal-edit-actions">
                    {!awaitingChanges && Date.parse(proposal.closesAt) <= Date.now() && (
                      <p className="disabled-note" role="status">
                        This proposal's closing time has passed. Edit it with a future closing time and resubmit for approval.
                      </p>
                    )}
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => onEdit(proposal)}
                    >
                      Edit proposal and resubmit
                    </button>
                  </div>
                )}

                <h3>{proposal.question}</h3>
                <p className="market-description">
                  {proposal.description}
                </p>

                <div className="market-meta">
                  <span>Submitted</span>
                  <span>{formatDate(proposal.submittedAt)}</span>
                </div>

                {proposal.status === "PENDING_APPROVAL" && !noFee && proposal.reviewPath !== "BOT" && <ReclaimProposalFee proposalId={proposal.id} />}

                <div className="market-meta">
                  <span>Market closes</span>
                  <span>{formatDate(proposal.closesAt)}</span>
                </div>

                <div className="market-meta">
                  <span>Resolution date</span>
                  <span>{formatDate(proposal.resolvesAt)}</span>
                </div>

                <div className="market-meta">
                  <span>Reference</span>
                  <span>{proposal.id.slice(0, 8)}…</span>
                </div>
              </article>
              );
            })}
          </div>
          ) : null}
          </>}
        </>
      )}
    </section>
  );
}