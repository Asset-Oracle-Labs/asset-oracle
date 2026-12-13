import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { ensureWalletSession, getWalletSession, subscribeWalletSession } from "../markets/marketApi";
import { listPartnerQuestions, votePartnerQuestion, VerifyApiError, type PartnerOutcome, type PartnerQuestion } from "../verify/verifyValidatorApi";
import { safeHttpUrl } from "../utils/safeUrl";
import { formatFigure } from "../utils/formatFigure";

/**
 * Asset Oracle Verify: questions sent by partner apps, for validators to check and vote on. A majority of
 * validators (3 of 5) proposes a result; the partner may dispute it once, and the dispute comes back here for a second vote.
 */
const OUTCOMES: readonly PartnerOutcome[] = ["YES", "NO", "INVALID"];
const STATUS_LABEL: Record<PartnerQuestion["status"], string> = {
  ACCEPTED: "Scheduled",
  AWAITING_EVIDENCE: "Collecting evidence",
  VOTING: "Needs votes",
  PROPOSED: "In challenge window",
  DISPUTED: "Disputed · vote again",
  FINAL: "Final",
  CANCELLED: "Cancelled",
};

function needsVote(question: PartnerQuestion) {
  return (question.status === "VOTING" || question.status === "DISPUTED") && !question.youVoted;
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const when = (value: string | null) => (value ? new Date(value).toLocaleString() : "");

export default function PartnerQuestionsPanel({ address, signMessage }: {
  address: string;
  signMessage: (message: string) => Promise<string>;
}) {
  const [questions, setQuestions] = useState<PartnerQuestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<{ message: string; signIn: boolean; off: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const [choices, setChoices] = useState<Record<string, PartnerOutcome>>({});
  const [sources, setSources] = useState<Record<string, string>>({});
  const [confirmAgainst, setConfirmAgainst] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [needed, setNeeded] = useState(2);
  const [hasSession, setHasSession] = useState(() => Boolean(getWalletSession(address)));

  useEffect(() => {
    setHasSession(Boolean(getWalletSession(address)));
    return subscribeWalletSession(() => setHasSession(Boolean(getWalletSession(address))));
  }, [address]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listPartnerQuestions(address);
      setQuestions(result.requests);
      if (typeof result.votesToDecide === "number" && result.votesToDecide >= 2) setNeeded(result.votesToDecide);
      setProblem(null);
      // Pre-fill each vote with the provider's recommendation, so agreeing with it is one click.
      setChoices((current) => {
        const next = { ...current };
        for (const question of result.requests) if (next[question.id] === undefined && question.evidence) next[question.id] = question.evidence.proposedOutcome;
        return next;
      });
      setSources((current) => {
        const next = { ...current };
        for (const question of result.requests) if (next[question.id] === undefined && question.evidence) next[question.id] = question.evidence.sourceUrl;
        return next;
      });
    } catch (error) {
      const status = error instanceof VerifyApiError ? error.status : 0;
      const code = error instanceof VerifyApiError ? error.code : "";
      setProblem({
        message: error instanceof Error ? error.message : "Partner questions could not be loaded. Try again.",
        signIn: status === 401,
        off: code === "VERIFY_DISABLED",
      });
    } finally {
      setLoading(false);
    }
  }, [address]);

  useEffect(() => {
    if (hasSession) void load();
  }, [hasSession, load]);

  async function signIn() {
    try {
      await ensureWalletSession(address, signMessage);
    } catch (error) {
      setProblem({ message: error instanceof Error ? error.message : "Wallet verification failed.", signIn: true, off: false });
    }
  }

  async function vote(question: PartnerQuestion) {
    const outcome = choices[question.id];
    const sourceUrl = (sources[question.id] ?? "").trim();
    if (!outcome) {
      setNotice("Choose YES, NO or INVALID first.");
      return;
    }
    if (!isHttpUrl(sourceUrl)) {
      setNotice("Add the link to the source you checked (http or https).");
      return;
    }
    // A vote against the provider's result needs a second, deliberate press.
    const recommended = question.evidence?.proposedOutcome;
    const confirmKey = `${question.id}-${outcome}`;
    if (recommended && outcome !== recommended && confirmAgainst !== confirmKey) {
      setConfirmAgainst(confirmKey);
      setNotice(`Your choice differs from the provider result (${recommended} from ${question.evidence!.provider}). Press the vote button again only if you are sure.`);
      return;
    }
    setConfirmAgainst(null);
    setSubmitting(question.id);
    setNotice("");
    try {
      const result = await votePartnerQuestion(address, question.id, outcome, sourceUrl);
      setNotice(result.decided
        ? "Vote recorded. Three validators agree, so the result is proposed and its challenge window has started."
        : `Vote recorded. ${needed} matching votes propose the result.`);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The vote could not be recorded. Try again.");
    } finally {
      setSubmitting(null);
    }
  }

  if (!hasSession) {
    return <div className="empty-state">
      <h3>Sign in to see partner questions</h3>
      <p>Partner questions come from apps using Asset Oracle Verify. Verify your validator wallet to load them.</p>
      <button className="primary-button" type="button" onClick={() => void signIn()}>Verify wallet</button>
      {problem && <p role="alert">{problem.message}</p>}
    </div>;
  }

  if (problem) {
    return <div className="empty-state">
      <h3>{problem.off ? "Asset Oracle Verify is not switched on yet" : "Partner questions could not be loaded"}</h3>
      <p>{problem.off ? "Questions from partner apps will appear here once the Verify pilot starts." : problem.message}</p>
      {problem.signIn
        ? <button className="primary-button" type="button" onClick={() => void signIn()}>Verify wallet again</button>
        : !problem.off && <button className="secondary-button" type="button" onClick={() => void load()} disabled={loading}>Retry</button>}
    </div>;
  }

  if (!questions) return <p role="status">Loading partner questions…</p>;

  const toVote = questions.filter(needsVote);
  const others = questions.filter((question) => !needsVote(question));

  return <div className="partner-questions">
    <p>Questions sent by partner apps through Asset Oracle Verify. Check each one against its source and vote. {needed} matching votes propose the result; the partner can dispute it once during its challenge window, and a disputed question comes back here for a second vote. Nothing here is on-chain.</p>
    <button className="secondary-button refresh-action-button" type="button" onClick={() => void load()} disabled={loading}>
      <RefreshCw size={16} className={loading ? "refresh-action-spinning" : ""} /> {loading ? "Refreshing..." : "Refresh"}
    </button>
    {notice && <p role="status">{notice}</p>}
    {toVote.length === 0
      ? <div className="empty-state"><h3>No partner questions need your vote</h3><p>A question appears here when its result is due, or when a partner disputes a result.</p></div>
      : <div className="validator-market-list">
        {toVote.map((question) => {
          const round = question.status === "DISPUTED" ? "dispute" : "resolution";
          const roundVotes = question.votes.filter((entry) => entry.round === round);
          const choice = choices[question.id];
          const busy = submitting === question.id;
          return <article className="validator-market-card" key={question.id}>
            <div className="validator-market-card-header"><span className="eyebrow">PARTNER QUESTION</span><strong>{question.externalId}</strong><span className="validator-status-pill">{STATUS_LABEL[question.status]}</span></div>
            <h2>{question.question}</h2>
            <p>{question.rules}</p>
            <div className="validator-market-meta"><span>{question.category}</span><span>Due {when(question.resolveAfter)}</span><span>Challenge window {question.challengeWindowHours} h</span></div>
            {question.evidence
              ? <div className="validator-evidence">
                <span>Provider result</span>
                <strong>{question.evidence.proposedOutcome} · {question.evidence.provider}</strong>
                <p>{question.evidence.metric}: {formatFigure(question.evidence.observedValue)} · Rule {question.evidence.comparison.replace("_", " ")} {formatFigure(question.evidence.targetValue)}</p>
                <p>Fetched {when(question.evidence.retrievedAt)}</p>
                <a href={safeHttpUrl(question.evidence.sourceUrl) ?? undefined} target="_blank" rel="noreferrer">Source: {question.evidence.sourceUrl} <ArrowUpRight size={13} /></a>
                <p>Evidence reference: {question.evidence.evidenceHash.slice(0, 12)}…{question.evidence.evidenceHash.slice(-8)}</p>
              </div>
              : <p className="disabled-note">{question.statusReason ?? "No provider result was available."} Check the question yourself and vote with the source you used.</p>}
            {question.dispute && question.status === "DISPUTED" && <div className="validator-evidence">
              <span>Partner's dispute</span>
              <p>{question.dispute.reason}</p>
              {question.dispute.evidenceUrl && <a href={safeHttpUrl(question.dispute.evidenceUrl) ?? undefined} target="_blank" rel="noreferrer">Partner's evidence <ArrowUpRight size={13} /></a>}
              <p>Proposed result being disputed: {question.outcome}. If validators do not decide within 7 days of {when(question.dispute.filedAt)}, the result becomes INVALID.</p>
            </div>}
            <span>Your decision</span>
            <div className="page-section-tabs" role="group" aria-label="Your decision">
              {OUTCOMES.map((outcome) => <button key={outcome} type="button" className={choice === outcome ? "active" : ""} aria-pressed={choice === outcome} disabled={busy}
                onClick={() => setChoices((current) => ({ ...current, [question.id]: outcome }))}>{outcome}</button>)}
            </div>
            <label htmlFor={`partner-source-${question.id}`}>Source URL used to verify this outcome</label>
            <input
              id={`partner-source-${question.id}`}
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://example.com/source"
              value={sources[question.id] ?? ""}
              onChange={(event) => setSources((current) => ({ ...current, [question.id]: event.target.value }))}
              disabled={busy}
              required
            />
            <p className="validator-vote-count">Votes so far: {roundVotes.length} · {roundVotes.map((entry) => entry.outcome).join(", ") || "none"} ({needed} matching needed)</p>
            <button className="primary-button" type="button" disabled={busy || !choice || !(sources[question.id] ?? "").trim()} onClick={() => void vote(question)}>
              {busy ? "Recording vote…" : choice ? `${question.status === "DISPUTED" ? "Re-review vote" : "Vote"} ${choice}` : "Choose an outcome"}
            </button>
          </article>;
        })}
      </div>}
    {others.length > 0 && <>
      <h3>Other partner questions</h3>
      <div className="validator-market-list">
        {others.map((question) => <article className="validator-market-card" key={question.id}>
          <div className="validator-market-card-header"><span className="eyebrow">PARTNER QUESTION</span><strong>{question.externalId}</strong><span className="validator-status-pill">{question.youVoted && (question.status === "VOTING" || question.status === "DISPUTED") ? "You voted · waiting for another validator" : STATUS_LABEL[question.status]}</span></div>
          <h2>{question.question}</h2>
          <div className="validator-market-meta">
            <span>Due {when(question.resolveAfter)}</span>
            {question.outcome && <span>Result: {question.outcome}</span>}
            {question.status === "PROPOSED" && question.proposedAt && <span>Window ends {new Date(Date.parse(question.proposedAt) + question.challengeWindowHours * 3_600_000).toLocaleString()}</span>}
            {question.finalizedAt && <span>Final {when(question.finalizedAt)}</span>}
          </div>
          {question.statusReason && <p>{question.statusReason}</p>}
        </article>)}
      </div>
    </>}
  </div>;
}
