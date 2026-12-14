import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, RefreshCw, Check, X } from "lucide-react";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { useAccount, useSignMessage } from "wagmi";
import {
  getProviderEvidenceReviewQueue,
  listProviderEvidence,
  reviewProviderEvidence,
  type ProviderMarketEvidence,
  type StoredMarketProposal,
} from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { safeHttpUrl } from "../utils/safeUrl";
import { shortTinyInText } from "../utils/tinyNumber";

type Props = {
  canReview?: boolean;
  proposals?: StoredMarketProposal[];
  address?: string;
  signMessage?: (message: string) => Promise<string>;
};

function readableValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "No value returned";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString() : "Unavailable";
  if (typeof value === "string") return value.length > 140 ? value.slice(0, 137) + "…" : value;
  if (Array.isArray(value)) return value.length ? `${value.length} records received` : "No records returned";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const preferred = ["value", "price", "close", "total", "observedValue", "result", "count"];
    for (const key of preferred) {
      if (record[key] !== undefined && record[key] !== value) return readableValue(record[key]);
    }
    return Object.keys(record).length ? "Data received and available for review" : "No data returned";
  }
  return "Unavailable";
}

function statusLabel(status: ProviderMarketEvidence["verificationStatus"]) {
  if (status === "ACCEPTED") return "Accepted";
  if (status === "REJECTED") return "Rejected";
  if (status === "STALE") return "Outdated";
  return "Awaiting validator review";
}

type PendingMarket = { proposalId: string; question: string; category: string; provider: string; observationTime: string; resolvesAt: string };
type Tab = "ready" | "notready" | "done";

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return `${new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short", hour12: false }).format(date)} WAT`;
}

// The validator review queue is kept for the visit, so reopening the tab shows it at once while it refreshes.
const reviewQueueCache = new Map<string, { evidence: ProviderMarketEvidence[]; pending: PendingMarket[] }>();

export default function ProviderEvidenceReviewPanel({ canReview = true, proposals, address: ownerAddress, signMessage: ownerSignMessage }: Props) {
  const { address: connectedAddress } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const address = ownerAddress ?? connectedAddress;
  const signMessage = ownerSignMessage ?? ((message: string) => signMessageAsync({ message }));
  const cacheKey = `${canReview ? "review" : "owner"}:${(address ?? "").toLowerCase()}`;
  const [evidence, setEvidence] = useState<ProviderMarketEvidence[]>(() => reviewQueueCache.get(cacheKey)?.evidence ?? []);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingMarket[]>(() => reviewQueueCache.get(cacheKey)?.pending ?? []);
  useEffect(() => {
    if (address) reviewQueueCache.set(cacheKey, { evidence, pending });
  }, [address, cacheKey, evidence, pending]);
  const [tab, setTab] = useState<Tab>("ready");
  const [loadedOnce, setLoadedOnce] = useState(false);

  const loadQueue = useCallback(async () => {
    if (!address) return;
    setLoading(true);
    setError("");
    try {
      if (canReview) {
        const result = await getProviderEvidenceReviewQueue(address, signMessage);
        setEvidence(result.evidence ?? []);
        setPending((result as { pending?: PendingMarket[] }).pending ?? []);
      } else {
        const approved = (proposals ?? []).filter((proposal) => proposal.status === "APPROVED");
        const results = await Promise.all(approved.map((proposal) => listProviderEvidence(proposal.id, address, signMessage)));
        setEvidence(results.flatMap((result) => result.evidence ?? []));
      }
    } catch (err) {
      setError(friendlyError(err, "Unable to load provider evidence."));
    } finally {
      setLoading(false);
      setLoadedOnce(true);
    }
  }, [address, canReview, proposals, signMessage]);

  const previousAddress = useRef(address);
  useEffect(() => {
    if (previousAddress.current === address) return;
    previousAddress.current = address;
    setEvidence([]);
    setPending([]);
    setLoadedOnce(false);
  }, [address]);

  // Validators see their lists as soon as the screen opens; no button press needed.
  useEffect(() => {
    if (canReview && address && !loadedOnce && !loading) void loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canReview, address, loadedOnce]);

  async function submitReview(item: ProviderMarketEvidence, decision: "ACCEPTED" | "REJECTED") {
    if (!address || !canReview) return;
    setBusyId(item.id);
    setError("");
    setNotice("");
    try {
      const result = await reviewProviderEvidence({
        proposalId: item.proposalId,
        evidenceId: item.id,
        address,
        decision,
        note: notes[item.id]?.trim() || undefined,
        signMessage,
      });
      setNotice(result.verificationStatus === "UNREVIEWED"
        ? "Your review was recorded. One more matching validator decision is required."
        : `Evidence is now ${statusLabel(result.verificationStatus)}.`);
      await loadQueue();
    } catch (err) {
      setError(friendlyError(err, "Unable to submit evidence review."));
    } finally {
      setBusyId("");
    }
  }

  // Three groups, so it is clear what is waiting for whom.
  type Group = "needs" | "waiting" | "done";
  const groups: Record<Group, ProviderMarketEvidence[]> = { needs: [], waiting: [], done: [] };
  for (const item of evidence) {
    const reviewed = item.acceptedReviews + item.rejectedReviews;
    if (item.verificationStatus !== "UNREVIEWED") groups.done.push(item);
    else if (canReview ? !item.myDecision : reviewed === 0) groups.needs.push(item);
    else groups.waiting.push(item);
  }
  const byOldest = (a: ProviderMarketEvidence, b: ProviderMarketEvidence) => Date.parse(a.retrievedAt) - Date.parse(b.retrievedAt);
  groups.needs.sort(byOldest);
  groups.waiting.sort(byOldest);
  groups.done.sort((a, b) => byOldest(b, a));
  const sections: Array<{ key: Group; title: string; note: string }> = canReview
    ? [
        { key: "needs", title: "Needs your review", note: "You have not reviewed these yet. Open the source, then accept or reject." },
        { key: "waiting", title: "Waiting for other validators", note: "You have already decided. Nothing more to do here." },
        { key: "done", title: "Finished", note: "Accepted, rejected or outdated. No action needed." },
      ]
    : [
        { key: "needs", title: "Waiting for validators", note: "No validator has reviewed these yet." },
        { key: "waiting", title: "Partly reviewed", note: "At least one validator has decided. One more matching decision is needed." },
        { key: "done", title: "Finished", note: "Accepted, rejected or outdated." },
      ];

  function renderCard(item: ProviderMarketEvidence) {
    const hasValue = item.normalizedValue !== null && item.normalizedValue !== undefined && item.normalizedValue !== "";
    const reviewCount = item.acceptedReviews + item.rejectedReviews;
    return (
      <article className="market-card" key={item.id}>
        <div className="market-card-top">
          <span className="market-category">{item.category ?? item.provider}</span>
          <span className="market-status">{statusLabel(item.verificationStatus)}</span>
        </div>
        <h3>{item.question ?? "Market evidence"}</h3>
        <div className="market-meta"><span>Provider response received</span><strong>Yes</strong></div>
        <div className="market-meta"><span>Required result found</span><strong>{hasValue ? "Yes" : "No"}</strong></div>
        <div className="market-meta"><span>Provider</span><span>{item.provider}</span></div>
        <div className="market-meta"><span>Result</span><strong>{readableValue(item.normalizedValue)}</strong></div>
        <div className="market-meta"><span>Retrieved</span><span>{new Date(item.retrievedAt).toLocaleString()}</span></div>
        <div className="market-meta"><span>Validator agreement</span><span>{reviewCount}/2 decisions · {item.acceptedReviews} accepted · {item.rejectedReviews} rejected</span></div>
        {safeHttpUrl(item.sourceUrl) && <p><a href={safeHttpUrl(item.sourceUrl)!} target="_blank" rel="noreferrer">Open provider source <ExternalLink size={14} /></a></p>}
        {item.reviews?.map((review) => (
          <div className="market-meta" key={review.validatorAddress}>
            <span>Validator {review.validatorAddress.slice(0, 6)}…</span>
            <span>{review.decision === "ACCEPTED" ? "Accepted" : "Rejected"}</span>
          </div>
        ))}
        {canReview && item.myDecision ? (
          <p role="status">Your decision: {item.myDecision === "ACCEPTED" ? "Accepted" : "Rejected"}. You cannot review this record again.</p>
        ) : canReview && item.verificationStatus === "UNREVIEWED" ? (
          <>
            {!hasValue && <p role="note">The required market result was not found. This evidence cannot be accepted; reject it or wait for a corrected collection.</p>}
            <label htmlFor={`evidence-note-${item.id}`}>Review note (optional)</label>
            <textarea id={`evidence-note-${item.id}`} rows={2} maxLength={500} value={notes[item.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Add a short reason for your decision." />
            <div className="hero-actions admin-proposal-actions">
              <button className="primary-button" type="button" disabled={!hasValue || !!busyId || loading} title={!hasValue ? "Cannot accept evidence without the required market result." : undefined} onClick={() => void submitReview(item, "ACCEPTED")}>
                <Check size={16} /> {busyId === item.id ? "Submitting..." : "Accept evidence"}
              </button>
              <button className="text-action" type="button" disabled={!!busyId || loading} onClick={() => void submitReview(item, "REJECTED")}>
                <X size={16} /> Reject evidence
              </button>
            </div>
          </>
        ) : null}
      </article>
    );
  }

  // The owner already sees collected evidence and its review status on the collection screen, so this view is for validators only.
  if (!canReview) return null;

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{canReview ? "VALIDATOR OPERATIONS" : "OWNER VIEW"}</span>
          <h2>{canReview ? "Evidence review" : "Evidence status and validator progress"}</h2>
          <p>{canReview
            ? "A saved record means the provider returned a response. “Required result found” means the market metric was extracted. Accept only when the result supports the market outcome."
            : "A saved record means the provider returned a response. “Required result found” means the market metric was extracted. Only authorized validators can submit reviews."}</p>
        </div>
      </div>
      <button className="primary-button" type="button" onClick={() => void loadQueue()} disabled={!address || loading || !!busyId}>
        <RefreshCw size={16} /> {loading ? "Loading evidence..." : "Refresh evidence"}
      </button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!address && <div className="empty-state"><p>Connect an authorized wallet to view provider evidence.</p></div>}
      {canReview ? (() => {
        const ready = groups.needs;
        const done = [...groups.waiting, ...groups.done];
        const notReady = pending;
        const tabs: Array<{ key: Tab; label: string; count: number; note: string }> = [
          { key: "ready", label: "Ready", count: ready.length, note: "The bot has collected these. Open the source, then accept or reject." },
          { key: "notready", label: "Not ready yet", count: notReady.length, note: "The bot is still working on these. Nothing for you to do yet." },
          { key: "done", label: "Done", count: done.length, note: "You have decided, or the evidence is already finished." },
        ];
        const active = tabs.find((item) => item.key === tab) ?? tabs[0]!;
        return (
          <>
            <ResponsiveSectionTabs as="nav" className="page-section-tabs evidence-tabs" ariaLabel="Provider evidence">
              {tabs.map((item) => (
                <button key={item.key} type="button" className={tab === item.key ? "active" : ""} aria-pressed={tab === item.key} onClick={() => setTab(item.key)}>
                  {item.label} ({item.count})
                </button>
              ))}
            </ResponsiveSectionTabs>
            <p className="market-description">{active.note}</p>
            {active.key === "ready" && (ready.length === 0
              ? <div className="empty-state"><p>{loading ? "Loading…" : "Nothing is waiting for your review right now."}</p></div>
              : <div className="market-grid admin-proposal-grid">{ready.map((item) => renderCard(item))}</div>)}
            {active.key === "notready" && (notReady.length === 0
              ? <div className="empty-state"><p>{loading ? "Loading…" : "No markets are waiting for the bot."}</p></div>
              : <div className="market-grid admin-proposal-grid">
                  {notReady.map((market) => (
                    <article className="market-card" key={market.proposalId}>
                      <div className="market-card-top">
                        <span className="market-category">{market.category}</span>
                        <span className="market-status">Not ready</span>
                      </div>
                      <h3>{shortTinyInText(market.question)}</h3>
                      <div className="market-meta"><span>Provider</span><span>{market.provider}</span></div>
                      <div className="market-meta"><span>Bot starts collecting</span><span>{formatWhen(market.observationTime)}</span></div>
                      <div className="market-meta"><span>Market resolves</span><span>{formatWhen(market.resolvesAt)}</span></div>
                    </article>
                  ))}
                </div>)}
            {active.key === "done" && (done.length === 0
              ? <div className="empty-state"><p>{loading ? "Loading…" : "Nothing finished yet."}</p></div>
              : <div className="market-grid admin-proposal-grid">{done.map((item) => renderCard(item))}</div>)}
          </>
        );
      })() : (
        <>
          {address && !loading && evidence.length === 0 && !error && <div className="empty-state"><p>No provider evidence is loaded yet. Press “Refresh evidence” to check for new records.</p></div>}
          {evidence.length > 0 && sections.filter((section) => groups[section.key].length > 0).map((section) => (
            <div key={section.key} className="evidence-group">
              <h3>{section.title} ({groups[section.key].length})</h3>
              <p className="market-description">{section.note}</p>
              <div className="market-grid admin-proposal-grid">
                {groups[section.key].map((item) => renderCard(item))}
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
