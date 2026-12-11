import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { API_BASE_URL } from "../config/env";
import { NETWORK } from "../config/network";
import { formatLagosDeadline } from "../utils/timeSlots";
import "./OwnerHealthPanel.css";
import { gasDaysLabel } from "../utils/gasDays";

type Health = {
  network: string;
  checkedAt: string;
  jobs: { job: string; lastStartedAt: string; lastFinishedAt: string; lastOk: boolean; lastReason: string | null; lastSuccessAt: string | null; consecutiveFailures: number }[];
  providers: { provider: string; pausedUntil: string; reason: string; active: boolean }[];
  queues: { pendingApproval: number; changesRequested: number; awaitingPublication: number; generatedCandidates: number };
  developerApi: { requestsToday: number; activeKeys: number; paidWallets: number };
  botWallet: { address: string | null; balanceRwa: string | null; lowGas: boolean | null };
  /** Every operating wallet's gas (newer backends). */
  wallets?: { role: string; label: string; address: string; balanceRwa: string | null; lowGas: boolean | null; dailyUseRwa: string | null; daysLeft: number | null }[];
  gasReserve?: { enabled: boolean; address: string | null; balanceRwa: string | null; targetRwa: string; dailyCapRwa: string; lowRwa: string };
};


const JOB_NAMES: Record<string, string> = {
  lifecycle: "Publish, close, settle",
  evidence: "Collect evidence",
  resolution: "Prepare results",
  telegram: "Telegram commands",
  generator: "Daily market generator",
};

/** How long ago a job last ran successfully before it counts as late (the generator runs once a day). */
function lateAfterMs(job: string): number {
  return job === "generator" ? 26 * 60 * 60_000 : 45 * 60_000;
}

function ago(iso: string | null): string {
  if (!iso) return "never";
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

/** Owner-only: is the bot running, are the data providers working, what is waiting for people. */
export default function OwnerHealthPanel({ address, authenticate }: {
  address: string | undefined;
  authenticate: () => Promise<{ token: string }>;
}) {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!address) { setError("Connect the owner wallet to continue."); return; }
    setLoading(true);
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API_BASE_URL}/api/markets/admin/health/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Unable to load the health page.");
      setHealth(data as Health);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the health page.");
    } finally {
      setLoading(false);
    }
  }, [address, authenticate]);

  useEffect(() => { void load(); }, [load]);

  const jobStatus = (job: Health["jobs"][number]): { label: string; tone: "ok" | "warn" | "bad" } => {
    if (!job.lastOk) return { label: `Failing (${job.consecutiveFailures} in a row)`, tone: "bad" };
    if (!job.lastSuccessAt || Date.now() - Date.parse(job.lastSuccessAt) > lateAfterMs(job.job)) return { label: "Late", tone: "warn" };
    return { label: "OK", tone: "ok" };
  };

  return (
    <div className="owner-health">
      <div className="owner-health-head">
        <p className="market-description">Live status of the bot, the data providers and the work queues on {NETWORK.label}. Times are Lagos time.</p>
        <button className="secondary-button refresh-action-button" type="button" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? "refresh-action-spinning" : ""} /> {loading ? "Checking…" : "Refresh"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {health && <>
        <section className="owner-health-block">
          <h3>Bot jobs</h3>
          {health.jobs.length === 0 ? <p className="site-note">No runs recorded yet. The bot records its runs from its next start; on mainnet the bot is off until launch.</p> : (
            <div className="owner-health-table" role="table">
              {health.jobs.map((job) => {
                const status = jobStatus(job);
                return (
                  <div className="owner-health-row" role="row" key={job.job}>
                    <span role="cell"><strong>{JOB_NAMES[job.job] ?? job.job}</strong></span>
                    <span role="cell" className={`owner-health-pill is-${status.tone}`}>{status.label}</span>
                    <span role="cell">Last run {ago(job.lastFinishedAt)}{job.lastOk ? "" : `: ${job.lastReason ?? "failed"}`}</span>
                    <span role="cell">Last success {ago(job.lastSuccessAt)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="owner-health-block">
          <h3>Gas</h3>
          {health.wallets && health.wallets.length > 0 ? (
            <div className="owner-health-table" role="table">
              {health.wallets.map((wallet) => {
                const days = gasDaysLabel(wallet.daysLeft, wallet.lowGas);
                return (
                  <div className="owner-health-row is-gas" role="row" key={wallet.address}>
                    <span role="cell"><strong>{wallet.label}</strong><br /><code>{wallet.address.slice(0, 8)}…{wallet.address.slice(-6)}</code></span>
                    <span role="cell">{wallet.balanceRwa === null ? "Could not read" : `${Number(wallet.balanceRwa).toFixed(3)} RWA`}{wallet.dailyUseRwa ? ` · uses ~${Number(wallet.dailyUseRwa).toFixed(3)}/day` : ""}</span>
                    <span role="cell" className={`owner-health-pill is-${wallet.balanceRwa === null ? "warn" : days.tone}`}>{wallet.balanceRwa === null ? "Unknown" : days.text}</span>
                  </div>
                );
              })}
            </div>
          ) : !health.botWallet.address ? <p className="site-note">The bot wallet address is not set on this backend.</p> : (
            <p>
              <span className={`owner-health-pill is-${health.botWallet.lowGas === null ? "warn" : health.botWallet.lowGas ? "bad" : "ok"}`}>
                {health.botWallet.balanceRwa === null ? "Could not read" : health.botWallet.lowGas ? "Low" : "OK"}
              </span>{" "}
              {health.botWallet.balanceRwa === null ? "" : `${Number(health.botWallet.balanceRwa).toFixed(4)} RWA`} · <code>{health.botWallet.address}</code>
            </p>
          )}
          {health.gasReserve && (
            <p className="site-note">
              {health.gasReserve.enabled
                ? <>Automatic top-ups are on: wallets below {health.gasReserve.lowRwa} RWA are filled to {health.gasReserve.targetRwa} RWA, at most {health.gasReserve.dailyCapRwa} RWA a day, from the gas reserve <code>{health.gasReserve.address}</code>{health.gasReserve.balanceRwa !== null ? ` (${Number(health.gasReserve.balanceRwa).toFixed(3)} RWA)` : ""}.</>
                : <>Automatic top-ups are off. To switch them on, add a separate gas reserve wallet's key as GAS_TOPUP_PRIVATE_KEY in Render, never the Treasury's.</>}
            </p>
          )}
        </section>

        <section className="owner-health-block">
          <h3>Data providers</h3>
          {health.providers.length === 0 ? <p className="site-note">No provider has been paused in the last 24 hours.</p> : (
            <div className="owner-health-table" role="table">
              {health.providers.map((provider) => (
                <div className="owner-health-row" role="row" key={provider.provider}>
                  <span role="cell"><strong>{provider.provider}</strong></span>
                  <span role="cell" className={`owner-health-pill is-${provider.active ? "bad" : "ok"}`}>{provider.active ? "Paused" : "Working again"}</span>
                  <span role="cell">{provider.active ? "Until" : "Was paused until"} {formatLagosDeadline(Date.parse(provider.pausedUntil))}</span>
                  <span role="cell">{provider.reason}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="owner-health-block">
          <h3>Waiting for people</h3>
          <div className="account-summary-grid admin-summary-grid">
            <article className="account-summary-card"><span>Proposals to approve</span><strong>{health.queues.pendingApproval}</strong></article>
            <article className="account-summary-card"><span>Changes requested</span><strong>{health.queues.changesRequested}</strong></article>
            <article className="account-summary-card"><span>Approved, not yet published</span><strong>{health.queues.awaitingPublication}</strong></article>
            <article className="account-summary-card"><span>Generated candidates</span><strong>{health.queues.generatedCandidates}</strong></article>
          </div>
        </section>

        <section className="owner-health-block">
          <h3>Developer API</h3>
          <div className="account-summary-grid admin-summary-grid">
            <article className="account-summary-card"><span>Requests today</span><strong>{health.developerApi.requestsToday.toLocaleString()}</strong></article>
            <article className="account-summary-card"><span>Active keys</span><strong>{health.developerApi.activeKeys}</strong></article>
            <article className="account-summary-card"><span>Paying wallets</span><strong>{health.developerApi.paidWallets}</strong></article>
          </div>
        </section>
        <p className="site-note">Checked {formatLagosDeadline(Date.parse(health.checkedAt))}.</p>
      </>}
    </div>
  );
}
