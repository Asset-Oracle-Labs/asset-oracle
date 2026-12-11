import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw, Download } from "lucide-react";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { collectProviderEvidence, ensureWalletSession, listProviderEvidence, type ProviderMarketEvidence, type StoredMarketProposal } from "../markets/marketApi";
import { API_BASE_URL } from "../config/env";
import { friendlyError } from "../utils/friendlyError";
import BotRefundSetup from "./BotRefundSetup";
import { safeHttpUrl } from "../utils/safeUrl";
import { useQueryTab } from "../hooks/useRouteTab";

const EVIDENCE_TABS = ["collect", "notready", "collected"] as const;

type Props = {
  address?: string;
  signMessage: (message: string) => Promise<string>;
  proposals: StoredMarketProposal[];
};

/** Used only if the server's own end-of-window time is not available yet. */
const BOT_GRACE_MS = 2 * 3_600_000;

/** What the bot reports for each market: stored evidence, why the last attempt failed, and when it stops trying. */
type EvidenceStatus = { proposalId: string; hasEvidence: boolean; lastAttemptedAt: string | null; lastError: string | null; windowEndsAt: string };

function providerLabel(value: string) {
  const labels: Record<string, string> = {
    "coingecko": "CoinGecko",
    "dexscreener": "DexScreener",
    "defillama": "DeFiLlama",
    "sportmonks": "Sportmonks",
    "api-football": "API-Football",
    "fred": "Federal Reserve Economic Data",
    "world-bank": "World Bank",
    "gdelt": "GDELT News",
    "open-meteo": "Open-Meteo",
  };
  return labels[value.toLowerCase()] ?? value.replaceAll("-", " ").replaceAll("_", " ");
}

function statusLabel(status: ProviderMarketEvidence["verificationStatus"]) {
  if (status === "ACCEPTED") return "Accepted";
  if (status === "REJECTED") return "Rejected";
  if (status === "STALE") return "Outdated";
  return "Awaiting validator review";
}

function readableValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "No value returned";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? value.toLocaleString() : "Unavailable";
  if (typeof value === "string") return value.length > 140 ? value.slice(0, 137) + "…" : value;
  if (Array.isArray(value)) return value.length ? `${value.length} records received` : "No records returned";
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["value", "price", "close", "total", "observedValue", "result", "count"]) {
      if (record[key] !== undefined) return readableValue(record[key]);
    }
    return Object.keys(record).length ? "Data received" : "No data returned";
  }
  return "Unavailable";
}

type Readiness = "human" | "checking" | "collected" | "ready" | "not-ready";

/** Evidence can only be collected once the market's observation time has passed, and only from a data provider. */
function readinessOf(proposal: StoredMarketProposal, evidence: ProviderMarketEvidence[] | undefined, now: number, status?: EvidenceStatus): Readiness {
  if (proposal.resolutionRule.sourceId.trim().toLowerCase() === "human-validation") return "human";
  if (status?.hasEvidence || (evidence && evidence.length > 0)) return "collected";
  if (evidence === undefined && !status) return "checking";
  const observation = Date.parse(proposal.resolutionRule.observationTime);
  if (Number.isFinite(observation) && observation > now) return "not-ready";
  if (status) {
    // The bot's time is over: the owner takes over, so it stays in "To collect".
    if (now > Date.parse(status.windowEndsAt)) return "ready";
    // The bot tried and the provider has no result yet: it waits here until the next try.
    if (status.lastError) return "not-ready";
  }
  return "ready";
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return `${new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short", hour12: false }).format(date)} WAT`;
}

function formatWait(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} days`;
}

export default function ProviderEvidenceCollectionPanel({ address, signMessage, proposals }: Props) {
  const [evidenceByProposal, setEvidenceByProposal] = useState<Record<string, ProviderMarketEvidence[]>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // The tab is part of the address: /admin/evidence?evidence=collected.
  const [tab, setTab] = useQueryTab("evidence-collection-tab", "evidence", EVIDENCE_TABS, "collect");
  const [statusById, setStatusById] = useState<Record<string, EvidenceStatus>>({});
  // Moves cards from "Not ready yet" to "Ready to collect" as their observation time passes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!address) {
      setEvidenceByProposal({});
      return;
    }
    let cancelled = false;
    void (async () => {
      for (const proposal of proposals.filter((item) => item.status === "APPROVED")) {
        try {
          const result = await listProviderEvidence(proposal.id, address, signMessage);
          if (!cancelled) setEvidenceByProposal((current) => ({ ...current, [proposal.id]: result.evidence ?? [] }));
        } catch (err) {
          if (!cancelled) setError(friendlyError(err, "Unable to load collected provider evidence."));
          // One failure (for example a cancelled sign-in) stops the loop instead of asking once per market.
          break;
        }
      }
    })();
    return () => { cancelled = true; };
  }, [address, proposals, signMessage]);

  // What the bot has done for each market. Refreshed every 30 seconds, so markets move between sections by themselves.
  useEffect(() => {
    if (!address) {
      setStatusById({});
      return;
    }
    let cancelled = false;
    async function loadStatuses() {
      try {
        const session = await ensureWalletSession(address as string, signMessage);
        const response = await fetch(`${API_BASE_URL}/api/market-evidence/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
          body: JSON.stringify({ address }),
        });
        if (!response.ok) return;
        const data = await response.json() as { statuses?: EvidenceStatus[] };
        if (!cancelled) setStatusById(Object.fromEntries((data.statuses ?? []).map((item) => [item.proposalId, item])));
      } catch {
        // Without the bot's status the screen falls back to the market times alone.
      }
    }
    void loadStatuses();
    const timer = window.setInterval(() => void loadStatuses(), 30_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [address, signMessage, proposals]);

  async function loadEvidence(proposalId: string) {
    if (!address) return;
    setBusyId(proposalId);
    setError("");
    try {
      const result = await listProviderEvidence(proposalId, address, signMessage);
      setEvidenceByProposal((current) => ({ ...current, [proposalId]: result.evidence ?? [] }));
    } catch (err) {
      setError(friendlyError(err, "Unable to load collected provider evidence."));
    } finally {
      setBusyId("");
    }
  }

  async function collectEvidence(proposalId: string, confirmRefresh = false) {
    if (!address) return;
    setBusyId(proposalId);
    setError("");
    setNotice("");
    try {
      const result = await collectProviderEvidence(proposalId, address, signMessage, confirmRefresh);
      setNotice(result.message);
      await loadEvidence(proposalId);
    } catch (err) {
      setError(friendlyError(err, "Unable to collect provider evidence."));
      setBusyId("");
    }
  }

  const approved = proposals.filter((proposal) => proposal.status === "APPROVED");
  const groups: Record<Readiness, StoredMarketProposal[]> = { ready: [], "not-ready": [], collected: [], checking: [], human: [] };
  for (const proposal of approved) groups[readinessOf(proposal, evidenceByProposal[proposal.id], now, statusById[proposal.id])].push(proposal);
  // After the bot's window ends (the server says when), these markets need the owner.
  const resolutionPassed = (proposal: StoredMarketProposal) => {
    const serverEnd = statusById[proposal.id] ? Date.parse(statusById[proposal.id]!.windowEndsAt) : NaN;
    if (Number.isFinite(serverEnd)) return now > serverEnd;
    const observation = Date.parse(proposal.resolutionRule.observationTime);
    const resolves = Date.parse(proposal.resolvesAt);
    return now > Math.max(Number.isFinite(observation) ? observation : 0, resolves) + BOT_GRACE_MS;
  };
  groups.ready.sort((a, b) => Number(resolutionPassed(b)) - Number(resolutionPassed(a)) || Date.parse(a.resolvesAt) - Date.parse(b.resolvesAt));
  groups["not-ready"].sort((a, b) => Date.parse(a.resolutionRule.observationTime) - Date.parse(b.resolutionRule.observationTime));

  function renderCard(proposal: StoredMarketProposal, kind: Readiness) {
    const evidence = evidenceByProposal[proposal.id] ?? [];
    const observation = Date.parse(proposal.resolutionRule.observationTime);
    return (
      <article className="market-card" key={proposal.id}>
        <div className="market-card-top">
          <span className="market-category">{proposal.category}</span>
          <span className="market-status">
            {kind === "ready" ? (resolutionPassed(proposal) ? "Needs you" : "Ready") : kind === "not-ready" ? "Not ready" : kind === "collected" ? "Collected" : kind === "human" ? "No provider" : "Checking"}
          </span>
        </div>
        <h3>{proposal.question}</h3>
        <p className="market-description">{proposal.description}</p>
        <div className="market-meta"><span>Provider</span><span>{providerLabel(proposal.resolutionRule.sourceId)}</span></div>
        <div className="market-meta"><span>Metric</span><span>{proposal.resolutionRule.metric.replaceAll("_", " ")}</span></div>
        <div className="market-meta"><span>Observation time</span><span>{formatWhen(proposal.resolutionRule.observationTime)}</span></div>

        {kind === "not-ready" && (
          <p className="disabled-note" role="status">
            {observation > now
              ? `Not ready. Evidence can be collected only after the observation time, in about ${formatWait(observation - now)}. The bot starts by itself then. Nothing to do yet.`
              : `Not ready. The bot tried and the provider has no usable result yet${statusById[proposal.id]?.lastError ? ` (${statusById[proposal.id]!.lastError})` : ""}. It stays here and the bot retries by itself.`}
          </p>
        )}
        {kind === "ready" && (
          <p className="disabled-note" role="status">
            {resolutionPassed(proposal)
              ? "The bot's time for this market is over and it could not collect. Collect it yourself. Validators were told to research it by hand."
              : "Ready. The bot is collecting this now, within a minute. You do not need to do anything."}
          </p>
        )}
        {kind === "human" && (
          <p className="disabled-note" role="status">This market is decided by validators from their own research, so there is no provider evidence to collect.</p>
        )}
        {kind === "checking" && <p className="disabled-note" role="status">Checking whether evidence was already collected…</p>}

        {kind !== "human" && kind !== "checking" && (
          <div className="hero-actions admin-proposal-actions">
            {kind === "ready" && (
              <button className="primary-button" type="button" disabled={!address || !!busyId} onClick={() => void collectEvidence(proposal.id)}>
                <Download size={16} /> {busyId === proposal.id ? "Collecting..." : "Collect evidence"}
              </button>
            )}
            {kind !== "collected" && (
              <button className="text-action" type="button" disabled={!address || !!busyId} onClick={() => void loadEvidence(proposal.id)}>
                <RefreshCw size={16} /> {busyId === proposal.id && kind !== "ready" ? "Loading..." : "Check again"}
              </button>
            )}
          </div>
        )}

        {evidence.map((item) => (
          <div className="verification-detail-card" key={item.id}>
            <div className="market-meta"><span>Provider response received</span><strong>Yes</strong></div>
            <div className="market-meta"><span>Required result found</span><strong>{item.normalizedValue === null || item.normalizedValue === undefined || item.normalizedValue === "" ? "No" : "Yes"}</strong></div>
            <div className="market-meta"><span>Result</span><strong>{readableValue(item.normalizedValue)}</strong></div>
            <div className="market-meta"><span>Review status</span><strong>{statusLabel(item.verificationStatus)}</strong></div>
            <div className="market-meta"><span>Retrieved</span><span>{new Date(item.retrievedAt).toLocaleString()}</span></div>
            <div className="market-meta"><span>Validator agreement</span><span>{item.acceptedReviews + item.rejectedReviews}/2 decisions</span></div>
            {safeHttpUrl(item.sourceUrl) && <a href={safeHttpUrl(item.sourceUrl)!} target="_blank" rel="noreferrer">Open source <ExternalLink size={14} /></a>}
          </div>
        ))}
      </article>
    );
  }

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">OWNER OPERATIONS</span>
          <h2>Collect provider evidence</h2>
          <p>A market is Not ready until its observation time arrives, or while the provider has no result yet. The moment it is Ready, the bot collects it by itself within a minute and tells the group. If the bot cannot collect it within its time window, the market is marked “Needs you” and the group is told. Once evidence is stored, collection is locked.</p>
        </div>
      </div>
      {!address && <p role="alert">Connect the configured owner wallet to collect provider evidence.</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {approved.length === 0 ? <div className="empty-state"><p>No approved proposals are loaded. Load normal and automated proposals first.</p></div> : (
        <>
          {(() => {
            const tabs: Array<{ key: "collect" | "notready" | "collected"; label: string; items: StoredMarketProposal[]; kind: Readiness; note: string; empty: string }> = [
              { key: "collect", label: "To collect", items: [...groups.ready, ...groups.checking], kind: "ready", note: "Ready markets the bot is collecting right now, and any the bot could not collect (marked Needs you). You only need to act on Needs you.", empty: "Nothing to collect. The bot has everything that is ready." },
              { key: "notready", label: "Not ready yet", items: groups["not-ready"], kind: "not-ready", note: "Waiting for the observation time, or for the provider to have a result. They move to Ready by themselves.", empty: "No markets are waiting." },
              { key: "collected", label: "Collected", items: groups.collected, kind: "collected", note: "Evidence is stored, by the bot or by you. It is now with the validators.", empty: "No evidence has been collected yet." },
            ];
            const active = tabs.find((item) => item.key === tab) ?? tabs[0]!;
            return (
              <>
                <ResponsiveSectionTabs as="nav" className="page-section-tabs evidence-tabs" ariaLabel="Provider evidence">
                  {tabs.map((item) => (
                    <button key={item.key} type="button" className={tab === item.key ? "active" : ""} aria-pressed={tab === item.key} onClick={() => setTab(item.key)}>
                      {item.label} ({item.items.length})
                    </button>
                  ))}
                </ResponsiveSectionTabs>
                <p className="market-description">{active.note}</p>
                {active.items.length === 0
                  ? <div className="empty-state"><p>{active.empty}</p></div>
                  : <div className="market-grid admin-proposal-grid">{active.items.map((proposal) => renderCard(proposal, readinessOf(proposal, evidenceByProposal[proposal.id], now, statusById[proposal.id]) === "checking" ? "checking" : active.kind))}</div>}
                {groups.human.length > 0 && <p className="market-description">{groups.human.length} approved {groups.human.length === 1 ? "market is" : "markets are"} decided by validators from their own research, so there is no provider evidence to collect.</p>}
              </>
            );
          })()}
        </>
      )}
      <BotRefundSetup />
    </section>
  );
}
