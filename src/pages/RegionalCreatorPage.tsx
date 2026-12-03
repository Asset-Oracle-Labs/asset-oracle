import { useCallback, useEffect, useState } from "react";
import { Globe, Plus, RefreshCw } from "lucide-react";
import { MarketProposalForm } from "../components/MarketProposalForm";
import ReleaseDatesPanel from "../components/ReleaseDatesPanel";
import ReleaseSchedulesPanel from "../components/ReleaseSchedulesPanel";
import {
  createRegionalProposal,
  ensureWalletSession,
  getMyProposals,
  getWalletSession,
  type StoredMarketProposal,
} from "../markets/marketApi";
import { formatDate } from "../utils/format";
import { friendlyError } from "../utils/friendlyError";

type Props = {
  address: string;
  signMessage: (message: string) => Promise<string>;
};

/** What the Regional creator sees for each status: first the bot's check, then the owner's approval. */
function statusLabel(proposal: StoredMarketProposal): string {
  if (proposal.onchainMarketId) return "LIVE";
  switch (proposal.status) {
    case "PENDING_APPROVAL": return proposal.botCheckedAt ? "WAITING FOR OWNER" : "BOT CHECKING";
    case "APPROVED": return "APPROVED · PUBLISHING";
    case "REJECTED": return "REJECTED";
    default: return proposal.status.replace(/_/g, " ");
  }
}

/**
 * Regional creator page: propose Regional markets for free. The bot pre-checks each proposal within a few minutes and
 * rejects any that break the market rules, with the reason. The rest wait for the owner wallet's approval. Approved
 * markets are published by the bot and settled by the validators' votes.
 */
export default function RegionalCreatorPage({ address, signMessage }: Props) {
  const [proposals, setProposals] = useState<StoredMarketProposal[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async (signIn = false) => {
    setError("");
    if (!getWalletSession(address)) {
      if (!signIn) return;
      try {
        await ensureWalletSession(address, signMessage);
      } catch (err) {
        setError(friendlyError(err, "Wallet sign-in failed."));
        return;
      }
    }
    setLoading(true);
    try {
      const result = await getMyProposals(address);
      setProposals((result.proposals ?? []).filter((item) => item.category === "Regional"));
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "Your proposals could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [address, signMessage]);

  useEffect(() => { void load(false); }, [load]);

  const waiting = proposals.some((item) => item.status === "PENDING_APPROVAL" || (item.status === "APPROVED" && !item.onchainMarketId));
  // While the bot is checking or publishing, refresh every 30 seconds so the status updates on its own.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => { void load(false); }, 30_000);
    return () => window.clearInterval(timer);
  }, [waiting, load]);

  return (
    <section className="page-section regional-creator-page">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><Globe size={14} /> REGIONAL CREATOR</span>
          <h1>Propose Regional markets</h1>
        </div>
      </header>

      <div className="account-summary-card">
        <p>Proposals here are <strong>free</strong>. You can only propose <strong>Regional</strong> markets.</p>
        <p>
          The bot checks each proposal within a few minutes and tells you if something is wrong. Proposals that pass go
          to the owner for approval. Approved markets are published automatically, and the validators vote on the
          result after the resolution time.
        </p>
        <p>
          Write criteria a validator can check without guessing: name the official source (for example the CBN or NBS
          website), the exact figure, and the date. The market must close at least 2 hours after you submit it.
        </p>
      </div>

      <div className="proposal-actions">
        <button className="primary-button" type="button" onClick={() => { setNotice(""); setFormOpen(true); }}>
          <Plus size={16} /> New Regional proposal
        </button>
        <button className="secondary-button" type="button" onClick={() => void load(true)} disabled={loading}>
          <RefreshCw size={16} /> {loaded ? "Refresh" : "Load my proposals"}
        </button>
      </div>

      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}

      {loaded && proposals.length === 0 && !loading && (
        <div className="empty-state"><h3>No Regional proposals yet</h3><p>Your proposals and the bot's decisions will appear here.</p></div>
      )}

      {proposals.length > 0 && (
        <div className="market-grid my-proposal-grid">
          {proposals.map((proposal) => (
            <article className="market-card" key={proposal.id}>
              <div className="market-card-top">
                <span className="market-category">Regional</span>
                <span className={`market-status proposal-status proposal-status-${proposal.status.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                  {statusLabel(proposal)}
                </span>
              </div>
              {proposal.status === "PENDING_APPROVAL" && proposal.botCheckedAt && (
                <div className="proposal-review-note" role="status">
                  <strong>Passed the bot's check</strong>
                  <p>Waiting for the owner's approval.</p>
                </div>
              )}
              {proposal.status === "REJECTED" && (
                <div className="proposal-review-note" role="status">
                  <strong>Rejected</strong>
                  <p>{proposal.reviewNote || "No reason was recorded."}</p>
                  <p>Fix the problem and submit a new proposal.</p>
                </div>
              )}
              <h3>{proposal.question}</h3>
              <div className="market-meta"><span>Submitted</span><span>{formatDate(proposal.submittedAt)}</span></div>
              <div className="market-meta"><span>Market closes</span><span>{formatDate(proposal.closesAt)}</span></div>
              <div className="market-meta"><span>Resolution date</span><span>{formatDate(proposal.resolvesAt)}</span></div>
            </article>
          ))}
        </div>
      )}

      <ReleaseSchedulesPanel address={address} signMessage={signMessage} mode="submit" />
      <ReleaseDatesPanel address={address} signMessage={signMessage} mode="submit" />

      {formOpen && (
        <MarketProposalForm
          address={address}
          signMessage={signMessage}
          lockedCategory="Regional"
          feeExempt
          submitProposal={(proposal) => createRegionalProposal(proposal, address, signMessage)}
          onClose={() => setFormOpen(false)}
          onCreated={(proposal) => {
            setFormOpen(false);
            setNotice("Submitted. The bot will check it within a few minutes, then it goes to the owner for approval.");
            setProposals((current) => [proposal, ...current.filter((item) => item.id !== proposal.id)]);
            setLoaded(true);
          }}
        />
      )}
    </section>
  );
}
