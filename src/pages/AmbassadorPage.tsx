import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import { useAccount, useChainId, useReadContract, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import {
  applyAmbassador, getApplicationQuestions, getMyAmbassador, getRewardClaims, submitAmbassadorContent,
  type AmbassadorDashboard, type ApplicationQuestion, type ApplicationStatus, type RewardWeek,
} from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { shortWallet } from "../utils/ambassadors";
import {
  claimableNow, daysUntil, formatTokenAmount, lagosDate, LEVEL_LABEL, percentOfBps, progressPercent, REFERRAL_STATE_LABEL,
} from "../utils/rewards";
import { chainNameFor, REWARDS_POT_ABI, rewardsPotFor, rewardTokenDecimals } from "../config/rewardsPots";
import { RewardsPausedNotice } from "../components/RewardsPausedNotice";
import { REWARDS_PAUSE_TERMS } from "../config/rewardsTerms";
import "./claimsPage.css";

type Sign = (message: string) => Promise<string>;

/** The ambassadors' Telegram group (owner, 21 Dec 2026). */
export const AMBASSADOR_TELEGRAM_URL = "https://t.me/+I4Y7SlcXkjFkZjZk";
const TELEGRAM_PATH = "M21.9 3.4 18.7 20c-.2 1.2-.9 1.5-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6.1 13.6l-5-1.6c-1.1-.3-1.1-1.1.2-1.6L20.8 2c.9-.3 1.7.2 1.1 1.4Z";

function JoinTelegramGroup() {
  return (
    <a className="primary-button ambassador-telegram" href={AMBASSADOR_TELEGRAM_URL} target="_blank" rel="noopener noreferrer"
      style={{ display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none", width: "fit-content" }}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d={TELEGRAM_PATH} /></svg>
      Join ambassadors group
    </a>
  );
}

/**
 * "Become an ambassador" and, once approved, the Ambassador dashboard (agreed by the founder on 21 Dec 2026).
 * Applying needs a connected wallet. The dashboard shows status, targets, points, content, weekly earnings with a
 * Claim button (mainnet, once the rewards pot is set), and the referrals list, which never shows stake amounts.
 */
export default function AmbassadorPage({ address, signMessage, onConnect }: { address: string | null; signMessage: Sign; onConnect: () => void }) {
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [dashboard, setDashboard] = useState<AmbassadorDashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    if (!address) return;
    setLoading(true); setError("");
    try {
      const data = await getMyAmbassador(address, signMessage);
      setApplication(data.application);
      setDashboard(data.dashboard);
    } catch (err) {
      setError(friendlyError(err, "Your ambassador status could not be loaded."));
    } finally { setLoading(false); }
  }

  useEffect(() => { setApplication(null); setDashboard(null); void load(); }, [address]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="page-section ambassador-page">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><Megaphone size={14} aria-hidden="true" /> AMBASSADORS</span>
          <h1>{dashboard ? "Ambassador dashboard" : "Become an ambassador"}</h1>
        </div>
      </header>
      {!address && (
        <div className="account-record-section">
          <p>Ambassadors bring real users to Asset Oracle. Connect your wallet to apply.</p>
          <button className="primary-button" type="button" onClick={onConnect}>Connect wallet</button>
        </div>
      )}
      {address && loading && !application && <p role="status">Loading…</p>}
      {error && <p role="alert">{error} <button type="button" className="secondary-button" onClick={() => void load()}>Try again</button></p>}
      {address && application?.state === "NONE" && <ApplicationForm address={address} signMessage={signMessage} onDone={() => void load()} />}
      {application?.state === "PENDING" && (
        <div className="account-record-section" role="status">
          <h2>Application under review</h2>
          <p>We received your application on {lagosDate(application.submittedAt)}. You'll see your dashboard here once it's approved.</p>
        </div>
      )}
      {application?.state === "DECLINED" && (
        <div className="account-record-section">
          <h2>Application not approved this time</h2>
          <p>You can apply again from {lagosDate(application.canApplyAgainAt)}.</p>
        </div>
      )}
      {address && dashboard && <Dashboard address={address} signMessage={signMessage} data={dashboard} onChange={() => void load()} />}
      <div className="account-record-section"><JoinTelegramGroup /></div>
      <ProgrammeRules />
    </section>
  );
}

function ProgrammeRules() {
  return (
    <details className="account-record-section">
      <summary>How the ambassador programme works</summary>
      <ul>
        <li>After approval there is a 30-day trial. It earns points only, and you need to bring 10 real users to pass.</li>
        <li>A real user is someone you referred who has made at least 3 predictions on 3 different days. Their points are held for 14 days.</li>
        <li>Each month your level comes from the real users you brought the month before: Bronze 15 (20%), Silver 40 (30%), Gold 100 (40%) of your referrals' trading fee.</li>
        <li>Missing the Bronze target two months in a row ends your place. You go back to being a normal user and affiliate.</li>
        <li>Shares come only from the trading fee on stakes, never from the settlement fee. Real USDT shares start on mainnet and are paid weekly: you claim them from your own wallet 24 hours after each week is posted.</li>
        <li>Each person can be referred only once. Wallets funded from your own wallet, or linked devices, mean removal and the loss of all points.</li>
        <li>Posts and videos earn points only after we approve them. Points track contribution and have no set value.</li>
        {REWARDS_PAUSE_TERMS.map((line) => <li key={line}>{line}</li>)}
      </ul>
    </details>
  );
}

function ApplicationForm({ address, signMessage, onDone }: { address: string; signMessage: Sign; onDone: () => void }) {
  const [questions, setQuestions] = useState<ApplicationQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getApplicationQuestions().then((data) => setQuestions(data.questions)).catch((err) => setError(friendlyError(err, "The form could not be loaded.")));
  }, []);

  const set = (id: string, value: unknown) => setAnswers((current) => ({ ...current, [id]: value }));
  const field = { width: "100%", minHeight: 42, padding: "8px 10px", borderRadius: 10, font: "inherit" } as const;

  async function submit() {
    if (!questions?.filter((q) => q.kind === "confirm").every((q) => answers[q.id] === true)) return;
    setBusy(true); setError("");
    try {
      await applyAmbassador(address, signMessage, answers);
      onDone();
    } catch (err) {
      setError(friendlyError(err, "Your application could not be sent."));
    } finally { setBusy(false); }
  }

  if (!questions) return error ? <p role="alert">{error}</p> : <p role="status">Loading the form…</p>;
  // Send application stays unavailable until both confirmations (age and rules) are ticked.
  const confirmed = questions.filter((q) => q.kind === "confirm").every((q) => answers[q.id] === true);
  return (
    <form className="account-record-section ambassador-form" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <p>Applying as {shortWallet(address)}. Every question is required unless it says optional.</p>
      {questions.map((q) => (
        <div key={q.id} className="ambassador-question" style={{ marginBottom: 14 }}>
          {q.kind === "confirm" ? (
            <label><input type="checkbox" checked={answers[q.id] === true} onChange={(event) => set(q.id, event.target.checked)} /> {q.label}</label>
          ) : (
            <label htmlFor={`amb-${q.id}`}><strong>{q.label}</strong>{q.required ? "" : " (optional)"}</label>
          )}
          {(q.kind === "text" || q.kind === "email") && (
            <input id={`amb-${q.id}`} style={field} type={q.kind === "email" ? "email" : "text"} maxLength={q.max}
              value={String(answers[q.id] ?? "")} onChange={(event) => set(q.id, event.target.value)} />
          )}
          {q.kind === "long" && (
            <textarea id={`amb-${q.id}`} style={{ ...field, minHeight: 90 }} maxLength={q.max}
              value={String(answers[q.id] ?? "")} onChange={(event) => set(q.id, event.target.value)} />
          )}
          {q.kind === "choice" && (
            <select id={`amb-${q.id}`} style={field} value={String(answers[q.id] ?? "")} onChange={(event) => set(q.id, event.target.value)}>
              <option value="">Choose…</option>
              {q.options?.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          )}
          {q.kind === "multi" && (
            <div role="group" aria-label={q.label}>
              {q.options?.map((option) => {
                const list = Array.isArray(answers[q.id]) ? answers[q.id] as string[] : [];
                return (
                  <label key={option} style={{ marginRight: 12 }}>
                    <input type="checkbox" checked={list.includes(option)}
                      onChange={(event) => set(q.id, event.target.checked ? [...list, option] : list.filter((item) => item !== option))} /> {option}
                  </label>
                );
              })}
            </div>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy || !confirmed}>{busy ? "Sending…" : "Send application"}</button>
      {!confirmed && <p className="disabled-note">Tick both boxes above to send your application.</p>}
    </form>
  );
}

function Dashboard({ address, signMessage, data, onChange }: { address: string; signMessage: Sign; data: AmbassadorDashboard; onChange: () => void }) {
  const trial = data.status === "TRIAL";
  return (
    <>
      <div className="account-record-section">
        <h2>Your status</h2>
        {trial ? (
          <>
            <p><strong>Trial:</strong> {data.trialDaysLeft ?? daysUntil(data.trialEndsAt)} days left (ends {lagosDate(data.trialEndsAt)}). Points only during the trial.</p>
            <Progress label="Real users in your trial" value={data.trialRealUsers ?? 0} target={data.trialTarget} />
          </>
        ) : (
          <>
            <p><strong>Level:</strong> {LEVEL_LABEL[data.level ?? ""] ?? "None"} ({percentOfBps(data.levelShareBps)} of your referrals' trading fee this month)</p>
            {data.missedMonths > 0 && <p role="status">You missed last month's target. Missing it again this month ends your place.</p>}
          </>
        )}
        <Progress label={`Real users this month (target ${data.monthlyTarget})`} value={data.realUsersThisMonth} target={data.monthlyTarget} />
        {data.nextLevel && <p>{data.nextLevel.needed} more real users this month for {LEVEL_LABEL[data.nextLevel.level]} next month.</p>}
      </div>

      <div className="account-record-section">
        <h2>Points</h2>
        <p>Earned: <strong>{data.points.earned.toLocaleString("en-US")}</strong> · Held (14 days): {data.points.held} · Cancelled: {data.points.cancelled}</p>
      </div>

      <Earnings address={address} data={data} />
      <Referrals rows={data.referrals} />
      <Content address={address} signMessage={signMessage} items={data.content} onChange={onChange} />
    </>
  );
}

function Progress({ label, value, target }: { label: string; value: number; target: number }) {
  const percent = progressPercent(value, target);
  return (
    <div style={{ margin: "8px 0" }}>
      <div>{label}: <strong>{value}</strong> / {target}</div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label}
        style={{ height: 8, borderRadius: 6, background: "var(--surface-2, rgba(127,127,127,0.2))" }}>
        <div style={{ width: `${percent}%`, height: "100%", borderRadius: 6, background: "var(--accent, #3b82f6)" }} />
      </div>
    </div>
  );
}

function Earnings({ address, data }: { address: string; data: AmbassadorDashboard }) {
  const [weeks, setWeeks] = useState<RewardWeek[] | null>(null);
  useEffect(() => { getRewardClaims(address).then((r) => setWeeks(r.weeks)).catch(() => setWeeks([])); }, [address]);
  return (
    <div className="account-record-section">
      <h2>Earnings</h2>
      <p>Your share of your referrals' trading fees, worked out every Monday. Each week can be claimed from your own wallet 24 hours after it's posted.</p>
      <p>Last week: <strong>{perChainAmount(data.earnings.thisWeek)}</strong></p>
      <RewardsPausedNotice address={address} />
      {(weeks ?? []).length === 0 && <p>No earnings yet. {data.status === "TRIAL" ? "The trial earns points only." : ""}</p>}
      {(weeks ?? []).length > 0 && (
        <table className="ambassador-table">
          <thead><tr><th>Week of</th><th>Chain</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {weeks!.map((week) => (
              <tr key={`${week.chainId}-${week.weekId}`}>
                <td>{lagosDate(week.weekStart)}</td>
                <td>{chainNameFor(week.chainId)}</td>
                <td>{formatTokenAmount(week.amount, rewardTokenDecimals(week.chainId))} USDT</td>
                <td><ClaimCell address={address} week={week} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ClaimCell({ address, week }: { address: string; week: RewardWeek }) {
  const pot = rewardsPotFor(week.chainId);
  const { address: connected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, query: { enabled: Boolean(hash) } });
  const paused = useReadContract({
    address: pot ?? undefined, abi: REWARDS_POT_ABI, functionName: "frozen", args: [address as `0x${string}`], chainId: week.chainId,
    query: { enabled: Boolean(pot) },
  });
  if (week.status !== "POSTED") return <span>Being posted</span>;
  if (!claimableNow(week)) return <span>Claimable from {lagosDate(week.claimableFrom)}</span>;
  if (!pot) return <span>Ready</span>;
  if (receipt.isSuccess) return <span role="status">Claimed</span>;
  if (paused.data === true) return <span>Paused</span>;
  if (!connected || connected.toLowerCase() !== address.toLowerCase()) return <span>Connect this wallet to claim</span>;
  if (chainId !== week.chainId) {
    return <button type="button" className="secondary-button" onClick={() => switchChain({ chainId: week.chainId })}>Switch to {chainNameFor(week.chainId)}</button>;
  }
  const busy = isPending || receipt.isLoading;
  return (
    <>
      <button type="button" className="primary-button" disabled={busy}
        onClick={() => writeContract({ address: pot, abi: REWARDS_POT_ABI, functionName: "claim", chainId: week.chainId,
          args: [BigInt(week.weekId), BigInt(week.amount), week.proof as `0x${string}`[]] })}>
        {busy ? "Confirm in wallet…" : "Claim"}
      </button>
      {error && <span role="alert"> {friendlyError(error, "The claim did not go through.")}</span>}
    </>
  );
}

/** "1.20 USDT" (or one figure per chain when earnings came from several chains), "—" for nothing. */
function perChainAmount(byChain: Record<string, string>): string {
  const parts = Object.entries(byChain).filter(([, amount]) => amount !== "0")
    .map(([chain, amount]) => `${formatTokenAmount(amount, rewardTokenDecimals(Number(chain)))} USDT`);
  return parts.length ? parts.join(" + ") : "—";
}

function Referrals({ rows }: { rows: AmbassadorDashboard["referrals"] }) {
  return (
    <div className="account-record-section">
      <h2>Your referrals ({rows.length})</h2>
      <p>Reach out to anyone who has gone quiet or hasn't made their first predictions yet.</p>
      {rows.length === 0 ? <p>No referrals yet. Share your link from the Referrals page.</p> : (
        <table className="ambassador-table">
          <thead><tr><th>User</th><th>Status</th><th>Last active</th><th>Predictions</th><th>Earned you this week</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.wallet}>
                <td>{row.username ?? shortWallet(row.wallet)}</td>
                <td>{REFERRAL_STATE_LABEL[row.state]}</td>
                <td>{lagosDate(row.lastActiveAt)}</td>
                <td>{row.predictions}</td>
                <td>{perChainAmount(row.earnedThisWeek)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Content({ address, signMessage, items, onChange }: { address: string; signMessage: Sign; items: AmbassadorDashboard["content"]; onChange: () => void }) {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send() {
    setBusy(true); setMessage("");
    try {
      await submitAmbassadorContent(address, signMessage, { url: url.trim(), note });
      setUrl(""); setNote(""); setMessage("Sent for review. Points are added once it's approved.");
      onChange();
    } catch (err) {
      setMessage(friendlyError(err, "That link could not be sent."));
    } finally { setBusy(false); }
  }
  const field = { minHeight: 42, padding: "0 10px", borderRadius: 10, font: "inherit" } as const;
  return (
    <div className="account-record-section">
      <h2>Content</h2>
      <p>Send the link to a post, thread or video about Asset Oracle. It earns points only after we approve it.</p>
      <div className="ambassadors-form">
        <input style={field} placeholder="https://…" value={url} onChange={(event) => setUrl(event.target.value)} aria-label="Link" />
        <input style={field} placeholder="Short note (optional)" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} aria-label="Note" />
        <button className="primary-button" type="button" disabled={busy || !url.trim().startsWith("https://")} onClick={() => void send()}>{busy ? "Sending…" : "Send for review"}</button>
      </div>
      {message && <p role="status">{message}</p>}
      {items.length > 0 && (
        <ul>
          {items.map((item) => (
            <li key={item.id}>{lagosDate(item.submittedAt)}: {item.note || item.url} · {item.status === "APPROVED" ? `Approved, ${item.points} points` : item.status === "DECLINED" ? "Not approved" : "Waiting for review"}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
