import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import { API_BASE_URL } from "../config/env";
import { formatLagosDeadline } from "../utils/timeSlots";
import { useScrollEdges } from "../hooks/useScrollEdges";
import {
  ATTACK_KIND_LABEL, SEVERITY_ORDER, attentionItems, findingProgress, findingTotals, gatewayState, hourlySeries, isResolved,
  relativeTime, shortAddress, type AttackKind, type AttackSummary, type ChainSecurity, type FindingStatus, type SecurityReport,
  type Severity,
} from "../utils/securityAttention";
import "./OwnerHealthPanel.css";
import "./OwnerSecurityPanel.css";

/**
 * Owner-only: Admin → Settings → Security. Read-only. Shows what needs someone now (worked out from everything below),
 * every audit finding with its fix progress, and per chain the controls that protect user funds: owners, pending
 * owners, pauses, agent gateways, pending validator and operator changes, open disputes, Quick Rounds prices and
 * rewards weeks; blocked scans and attacks counted on the backend; then the key plan and the path to mainnet sign-off. Nothing here sends a transaction: pausing or
 * cancelling a change is done from the owner wallet or the guardian key, following the security runbook.
 *
 * `sample` renders without a backend (the design preview does this); the live page never shows sample data.
 */

const SEVERITY_LABEL: Record<Severity, string> = { HIGH: "High", MEDIUM: "Medium", LOW: "Low", INFO: "Info" };
const SEVERITY_TONE: Record<Severity, string> = { HIGH: "is-bad", MEDIUM: "is-warn", LOW: "is-quiet", INFO: "is-quiet" };
const STATUS_LABEL: Record<FindingStatus, string> = {
  OPEN: "Open", FIX_IN_REVIEW: "Fix in review", FIXED: "Fixed", ACCEPTED: "Accepted", WITHDRAWN: "Withdrawn",
};
const STATUS_TONE: Record<FindingStatus, string> = {
  OPEN: "is-bad", FIX_IN_REVIEW: "is-warn", FIXED: "is-ok", ACCEPTED: "is-warn", WITHDRAWN: "is-quiet",
};

function percent(done: number, total: number): number {
  return total ? Math.round((done / total) * 100) : 0;
}

export default function OwnerSecurityPanel({ address, authenticate, sample }: {
  address: string | undefined;
  authenticate: () => Promise<{ token: string }>;
  sample?: SecurityReport;
}) {
  const [report, setReport] = useState<SecurityReport | null>(sample ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [severity, setSeverity] = useState<Severity | "ALL">("ALL");
  const [showResolved, setShowResolved] = useState(false);
  const [openId, setOpenId] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [chipsRef, chipsEdges] = useScrollEdges<HTMLDivElement>(report?.findings.length);

  const load = useCallback(async () => {
    if (sample) { setReport(sample); setNow(Date.now()); return; }
    if (!address) { setError("Connect the owner wallet to continue."); return; }
    setLoading(true);
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/markets/admin/security/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Unable to load the security page.");
      setReport(data as SecurityReport);
      setNow(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the security page.");
    } finally {
      setLoading(false);
    }
  }, [address, authenticate, sample]);

  useEffect(() => { void load(); }, [load]);
  // Countdowns move every minute without a reload; the data itself refreshes on the button.
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(tick);
  }, []);

  const attention = useMemo(() => (report ? attentionItems(report, now) : []), [report, now]);
  const totals = useMemo(() => findingTotals(report?.findings ?? []), [report]);
  const shownFindings = useMemo(() => (report?.findings ?? [])
    .filter((finding) => severity === "ALL" || finding.severity === severity)
    .filter((finding) => showResolved || !isResolved(finding.status))
    .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)), [report, severity, showResolved]);

  return (
    <div className="owner-health owner-security">
      <div className="owner-health-head">
        <p className="market-description">
          Audit findings, fix progress and the controls that protect user funds, on every chain. Read-only: changes are
          made from the owner wallet, following the security runbook. Times are Lagos time.
        </p>
        <button className="secondary-button refresh-action-button" type="button" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? "refresh-action-spinning" : ""} /> {loading ? "Checking…" : "Refresh"}
        </button>
      </div>
      {report?.sample && <p className="owner-security-sample" role="note">Sample data for this preview. The findings are from the audit report of {report.audit?.reportDate}; every chain value is made up.</p>}
      {error && <p role="alert">{error}</p>}
      {report && <>
        <section className="owner-health-block">
          <h3><ShieldAlert size={18} aria-hidden /> Needs attention now</h3>
          {attention.length === 0 ? <p className="site-note">Nothing needs anyone right now.</p> : (
            <ul className="owner-security-attention">
              {attention.map((item, index) => (
                <li key={index}>
                  <span className={`owner-health-pill is-${item.tone}`}>{item.tone === "bad" ? "Act now" : "Check"}</span>
                  <span>{item.chain && <strong>{item.chain}: </strong>}{item.text}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {report.attacks !== undefined && <AttackBlock summary={report.attacks} network={report.network} now={now} />}

        <section className="owner-health-block">
          <h3>Audit findings</h3>
          {report.audit ? (
            <p className="site-note">Report of {report.audit.reportDate} on commit <code>{report.audit.commit}</code>. Verdict: {report.audit.verdict}.</p>
          ) : (
            <p className="site-note">No findings are loaded on this backend. Set SECURITY_FINDINGS_JSON on the backend service to show them.</p>
          )}
          {report.findings.length > 0 && <>
            <div className="account-summary-grid admin-summary-grid owner-security-counts">
              {SEVERITY_ORDER.map((level) => (
                <article key={level} className="account-summary-card">
                  <span>{SEVERITY_LABEL[level]}</span>
                  <strong>{totals.bySeverity[level].open} open</strong>
                  <small>{totals.bySeverity[level].resolved} fixed or accepted</small>
                </article>
              ))}
            </div>
            <div className="owner-security-progress">
              <div className="owner-security-bar" role="progressbar" aria-label="Fix steps done" aria-valuenow={percent(totals.stepsDone, totals.stepsTotal)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${percent(totals.stepsDone, totals.stepsTotal)}%` }} />
              </div>
              <span>{totals.resolved} of {totals.total} findings closed · {totals.stepsDone} of {totals.stepsTotal} fix steps done</span>
            </div>
            <div ref={chipsRef} className={`owner-security-chips scroll-edges ${chipsEdges}`} role="group" aria-label="Severity">
              {(["ALL", ...SEVERITY_ORDER] as const).map((level) => (
                <button key={level} type="button" className={`owner-security-chip${severity === level ? " is-active" : ""}`} aria-pressed={severity === level} onClick={() => setSeverity(level)}>
                  {level === "ALL" ? "All" : SEVERITY_LABEL[level]}
                </button>
              ))}
            </div>
            <label className="owner-security-toggle">
              <input type="checkbox" checked={showResolved} onChange={(event) => setShowResolved(event.target.checked)} /> Show fixed, accepted and withdrawn
            </label>
            <div className="owner-health-table">
              {shownFindings.length === 0 && <p className="site-note">No finding matches this filter.</p>}
              {shownFindings.map((finding) => {
                const progress = findingProgress(finding);
                const open = openId === finding.id;
                return (
                  <div key={finding.id} className="owner-security-finding">
                    <button type="button" className="owner-health-row owner-security-row" aria-expanded={open} onClick={() => setOpenId(open ? "" : finding.id)}>
                      <span><span className={`owner-health-pill ${SEVERITY_TONE[finding.severity]}`}>{SEVERITY_LABEL[finding.severity]}</span> <strong>{finding.id}</strong></span>
                      <span>{finding.title}<br /><small>{finding.component}{finding.owner ? ` · ${finding.owner}` : ""}</small></span>
                      <span className={`owner-health-pill ${STATUS_TONE[finding.status]}`}>{STATUS_LABEL[finding.status]}</span>
                      <span className="owner-security-mini"><span className="owner-security-bar"><span style={{ width: `${percent(progress.done, progress.total)}%` }} /></span>{progress.done}/{progress.total}</span>
                    </button>
                    {open && (
                      <div className="owner-security-detail">
                        {finding.note && <p>{finding.note}</p>}
                        {finding.steps.length > 0 && <ol>{finding.steps.map((step) => <li key={step.label} className={step.done ? "is-done" : ""}>{step.done ? "✓ " : ""}{step.label}</li>)}</ol>}
                        {finding.reproTest && <p className="site-note">Reproduction: <code>{finding.reproTest}</code> in <code>AuditFinal.test.ts</code>. It passes while the bug is there; once fixed, change it to expect the revert.</p>}
                        {finding.fixLink && <p><a href={finding.fixLink} target="_blank" rel="noreferrer">Fix pull request <ExternalLink size={12} aria-hidden /></a></p>}
                        {finding.verifiedAt && <p className="site-note">Confirmed by the auditor at <code>{finding.verifiedAt}</code>.</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>}
        </section>

        {report.chains.map((chain) => <ChainBlock key={chain.chainId} chain={chain} now={now} />)}

        {report.keyHolders.length > 0 && (
          <section className="owner-health-block">
            <h3>Who holds each key</h3>
            <div className="owner-health-table">
              {report.keyHolders.map((key) => (
                <div key={key.role} className="owner-health-row owner-security-key">
                  <span><strong>{key.role}</strong></span>
                  <span>{key.holder}</span>
                  <span><small>Plan: {key.target}</small></span>
                  <span className={`owner-health-pill is-${key.state === "ok" ? "ok" : "warn"}`}>{key.state === "ok" ? "Matches plan" : "To do"}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {report.signOff.length > 0 && (
          <section className="owner-health-block">
            <h3>Path to mainnet sign-off</h3>
            <ol className="owner-security-signoff">
              {report.signOff.map((item) => <li key={item.step} className={item.done ? "is-done" : ""}><span aria-hidden>{item.done ? "✓" : "○"}</span> {item.step} <small>({item.owner})</small></li>)}
            </ol>
          </section>
        )}
        <p className="site-note">Checked {formatLagosDeadline(Date.parse(report.checkedAt))}.</p>
      </>}
    </div>
  );
}

function ChainBlock({ chain, now }: { chain: ChainSecurity; now: number }) {
  const link = (address: string) => (
    <a href={`${chain.explorerUrl}/address/${address}`} target="_blank" rel="noreferrer"><code>{shortAddress(address)}</code></a>
  );
  return (
    <section className="owner-health-block owner-security-chain">
      <h3>{chain.name} <small>(chain {chain.chainId})</small> {!chain.readOk && <span className="owner-health-pill is-warn">Read failed</span>}</h3>
      {!chain.readOk && <p className="site-note">{chain.readError ?? "Could not read the chain."}</p>}
      {chain.notDeployed.length > 0 && (
        <p className="site-note">Not deployed yet on this chain: {chain.notDeployed.join(", ")}. The next contract release isn't live here, so its checks start once it is.</p>
      )}

      {chain.readOk && <>
        <h4>Contracts</h4>
        {chain.contracts.length === 0 ? <p className="site-note">No contract is listed for this chain.</p> : (
          <div className="owner-health-table owner-security-contracts">
            <div className="owner-health-row owner-security-contract is-head" aria-hidden>
              <span>Contract</span><span>Owner</span><span>Pending owner</span><span>Paused</span><span>Agent gateway</span>
            </div>
            {chain.contracts.map((contract) => {
              const gateway = gatewayState(contract);
              return (
                <div key={contract.key} className="owner-health-row owner-security-contract">
                  <span><strong>{contract.name}</strong><br />{link(contract.address)}{!contract.hasCode && <> <span className="owner-health-pill is-bad">No contract</span></>}</span>
                  <span data-label="Owner">{contract.owner ? <>{link(contract.owner)}{contract.ownerIsContract === false && <><br /><small>Single key</small></>}{contract.ownerIsContract && <><br /><small>Contract</small></>}</> : "n/a"}</span>
                  <span data-label="Pending owner">{contract.pendingOwner ? <span className="owner-health-pill is-warn">{shortAddress(contract.pendingOwner)}</span> : "none"}</span>
                  <span data-label="Paused">{contract.paused === null ? "n/a" : <span className={`owner-health-pill is-${contract.paused ? "warn" : "ok"}`}>{contract.paused ? "Paused" : "Running"}</span>}</span>
                  <span data-label="Agent gateway">{gateway === null ? (contract.agentGateway === null ? "n/a" : "Not checked yet") : <span className={`owner-health-pill is-${gateway === "ok" ? "ok" : "bad"}`}>{gateway === "ok" ? "Agent Allowance" : gateway === "wrong" ? "Wrong address" : "Not set"}</span>}</span>
                </div>
              );
            })}
          </div>
        )}

        <h4>Pending changes</h4>
        {chain.pending.length === 0 ? <p className="site-note">No validator, operator or ownership change is pending.</p> : (
          <div className="owner-health-table">
            {chain.pending.map((change) => (
              <div key={`${change.contract}-${change.detail}`} className="owner-health-row">
                <span><strong>{change.contract}</strong><br /><small>{change.detail}</small></span>
                <span>{shortAddress(change.current)} → {shortAddress(change.next)}</span>
                <span>{change.kind === "OWNERSHIP" ? "Waiting for acceptOwnership" : change.effectiveAt ? `Can take effect ${relativeTime(change.effectiveAt, now)}` : "Effective time unknown"}</span>
                <span className={`owner-health-pill is-${change.planned ? "ok" : "bad"}`}>{change.planned ? "Planned" : "Not listed"}</span>
              </div>
            ))}
          </div>
        )}

        <h4>Open disputes</h4>
        {chain.disputeCheck === "unsupported" ? <p className="site-note">The Verify contract here is an older version; disputes are checked once Verify V2 is live.</p>
          : chain.disputeCheck === "none" ? <p className="site-note">No Verify contract is listed for this chain.</p>
            : chain.disputes.length === 0 ? <p className="site-note">No dispute is open among the latest {chain.questionsChecked} questions.</p> : (
              <div className="owner-health-table">
                {chain.disputes.map((dispute) => {
                  const pastTarget = Date.parse(dispute.targetAt) <= now;
                  const pastTimeout = Date.parse(dispute.timeoutAt) <= now;
                  return (
                    <div key={dispute.questionId} className="owner-health-row">
                      <span><strong>Market #{dispute.marketId}</strong><br /><small>Verify question {dispute.questionId}</small></span>
                      <span>Filed {relativeTime(dispute.filedAt, now)} · {dispute.votes} of 3 votes</span>
                      <span>48-hour target {relativeTime(dispute.targetAt, now)}<br /><small>Timeout {formatLagosDeadline(Date.parse(dispute.timeoutAt))}</small></span>
                      <span className={`owner-health-pill is-${pastTimeout || pastTarget ? "bad" : "warn"}`}>{pastTimeout ? "Timed out" : pastTarget ? "Overdue" : "Open"}</span>
                    </div>
                  );
                })}
              </div>
            )}

        {chain.quickRounds.length > 0 && <>
          <h4>Quick Rounds prices</h4>
          <div className="owner-health-table">
            {chain.quickRounds.map((price) => (
              <div key={price.asset} className="owner-health-row">
                <span><strong>{price.asset}</strong>{price.thinPair && <><br /><small>Thin pair (AUD-M5)</small></>}</span>
                <span>{price.lastPrice ?? "No price record"}</span>
                <span>{price.lastRecordedAt ? `Last recorded ${relativeTime(price.lastRecordedAt, now)}` : "Older contract or no price yet"}</span>
                <span className={`owner-health-pill is-${price.alerts.length ? "warn" : "ok"}`}>{price.alerts.length ? `${price.alerts.length} alert${price.alerts.length > 1 ? "s" : ""}` : "OK"}</span>
              </div>
            ))}
          </div>
        </>}

        {chain.rewardsWeeks.length > 0 && <>
          <h4>Rewards pot weeks (24-hour cancel window)</h4>
          <div className="owner-health-table">
            {chain.rewardsWeeks.map((week) => (
              <div key={week.weekId} className="owner-health-row">
                <span><strong>Week {week.weekId}</strong></span>
                <span>{week.total}</span>
                <span>{week.cancelled ? "Cancelled" : `Cancellable until ${formatLagosDeadline(Date.parse(week.cancellableUntil))}`}</span>
                <span className={`owner-health-pill is-${week.rootMatches === null ? "warn" : week.rootMatches ? "ok" : "bad"}`}>{week.rootMatches === null ? "No record" : week.rootMatches ? "Root matches" : "Root differs"}</span>
              </div>
            ))}
          </div>
        </>}
      </>}
    </section>
  );
}

function AttackBlock({ summary, network, now }: { summary: AttackSummary | null; network: string; now: number }) {
  if (!summary) {
    return (
      <section className="owner-health-block">
        <h3>Blocked scans and attacks</h3>
        <p className="site-note">The counts couldn't be read just now. Try Refresh.</p>
      </section>
    );
  }
  const series = hourlySeries(summary, now);
  const peak = Math.max(1, ...series.map((point) => point.count));
  const kinds = Object.keys(ATTACK_KIND_LABEL) as AttackKind[];
  return (
    <section className="owner-health-block owner-security-attacks">
      <h3>Blocked scans and attacks <small>(backend)</small></h3>
      <p className="site-note">
        Requests the backend turned away. Nothing here got through. Addresses are kept only as a code, never the address itself.
        {network === "mainnet" ? " Scans of the website itself show in Cloudflare, under Security, Events." : " The testnet website is a static site on Render, which doesn't count scans."}
      </p>
      <div className="account-summary-grid admin-summary-grid owner-security-counts">
        <article className="account-summary-card"><span>Last 24 hours</span><strong>{summary.last24h.total.toLocaleString("en-US")}</strong><small>{summary.last24h.addresses.toLocaleString("en-US")} addresses</small></article>
        <article className="account-summary-card"><span>Last 7 days</span><strong>{summary.last7d.total.toLocaleString("en-US")}</strong><small>{summary.last7d.addresses.toLocaleString("en-US")} addresses</small></article>
        <article className="account-summary-card"><span>Scanner probes, 24 h</span><strong>{summary.last24h.probes.toLocaleString("en-US")}</strong><small>Like /.env or /wp-admin</small></article>
      </div>
      <div className="owner-security-hours" role="img" aria-label={`Blocked requests in each of the last 24 hours, up to ${peak} in one hour`}>
        {series.map((point) => (
          <span key={point.hour} title={`${formatLagosDeadline(Date.parse(point.hour))}: ${point.count}`} style={{ height: `${Math.max(4, Math.round((point.count / peak) * 100))}%` }} className={point.count === 0 ? "is-empty" : ""} />
        ))}
      </div>
      <p className="site-note owner-security-hours-legend"><span>24 hours ago</span><span>Now</span></p>
      <h4>By kind</h4>
      <div className="owner-health-table">
        <div className="owner-health-row owner-security-attack-row is-head" aria-hidden><span>Kind</span><span>24 hours</span><span>7 days</span></div>
        {kinds.map((kind) => (
          <div key={kind} className="owner-health-row owner-security-attack-row">
            <span>{ATTACK_KIND_LABEL[kind]}</span>
            <span data-label="24 h">{summary.last24h.byKind[kind].toLocaleString("en-US")}</span>
            <span data-label="7 days">{summary.last7d.byKind[kind].toLocaleString("en-US")}</span>
          </div>
        ))}
      </div>
      {summary.topPaths.length > 0 && <>
        <h4>Most asked for, last 7 days</h4>
        <div className="owner-health-table">
          {summary.topPaths.map((row) => (
            <div key={`${row.kind}-${row.path}`} className="owner-health-row owner-security-attack-row">
              <span><code>{row.path}</code></span>
              <span>{row.probe ? <span className="owner-health-pill is-warn">Probe</span> : <small>{ATTACK_KIND_LABEL[row.kind]}</small>}</span>
              <span>{row.count.toLocaleString("en-US")}</span>
            </div>
          ))}
        </div>
      </>}
      {summary.busiestAddresses.length > 0 && <>
        <h4>Busiest addresses, last 24 hours</h4>
        <p className="site-note">{summary.busiestAddresses.map((row) => `${row.address} (${row.count.toLocaleString("en-US")})`).join(", ")}</p>
      </>}
    </section>
  );
}
