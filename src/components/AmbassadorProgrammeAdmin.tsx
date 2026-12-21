import { useEffect, useState } from "react";
import {
  decideAmbassadorApplication, decideAmbassadorContent, flagAmbassadorReferral, getAmbassadorApplications, getAmbassadorContentQueue,
  removeAmbassadorForAbuse, type AmbassadorApplication, type AmbassadorContentItem,
} from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import { shortWallet } from "../utils/ambassadors";
import { lagosDate } from "../utils/rewards";

type Sign = (message: string) => Promise<string>;

/**
 * Owner: ambassador applications (approve or decline with one tap), content waiting for review, and the abuse tools
 * (flag a referral; remove an ambassador and wipe their points). Agreed by the founder on 21 Dec 2026.
 */
export default function AmbassadorProgrammeAdmin({ address, signMessage, onChanged }: { address: string; signMessage: Sign; onChanged: () => void }) {
  const [applications, setApplications] = useState<AmbassadorApplication[] | null>(null);
  const [content, setContent] = useState<AmbassadorContentItem[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [points, setPoints] = useState<Record<string, string>>({});
  const [flagWallet, setFlagWallet] = useState("");
  const [flagReason, setFlagReason] = useState("");
  const [abuseWallet, setAbuseWallet] = useState("");
  const [abuseReason, setAbuseReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [apps, queue] = await Promise.all([getAmbassadorApplications(address, signMessage), getAmbassadorContentQueue(address, signMessage)]);
      setApplications(apps.applications);
      setContent(queue.content);
    } catch (err) {
      setError(friendlyError(err, "Applications could not be loaded."));
    }
  }
  useEffect(() => { void load(); }, [address]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action: () => Promise<unknown>, done: string, fallback: string) {
    setBusy(true); setNotice(""); setError("");
    try {
      await action();
      setNotice(done);
      await load();
      onChanged();
    } catch (err) {
      setError(friendlyError(err, fallback));
    } finally { setBusy(false); }
  }

  const pending = (applications ?? []).filter((app) => app.status === "PENDING");
  const field = { minHeight: 42, padding: "0 10px", borderRadius: 10, font: "inherit" } as const;
  return (
    <>
      <section className="account-record-section">
        <h2>Ambassador applications ({pending.length} waiting)</h2>
        {applications === null && !error && <p role="status">Loading…</p>}
        {applications && pending.length === 0 && <p>No applications waiting.</p>}
        {pending.map((app) => (
          <div key={app.wallet} className="ambassador-application" style={{ borderTop: "1px solid var(--border, rgba(127,127,127,0.3))", padding: "10px 0" }}>
            <p>
              <strong>{app.username ?? shortWallet(app.wallet)}</strong> · {shortWallet(app.wallet)} · applied {lagosDate(app.submittedAt)}<br />
              {app.activity.predictions} predictions{app.activity.firstPredictionAt ? ` since ${lagosDate(app.activity.firstPredictionAt)}` : ""}
              {" "}· last {lagosDate(app.activity.lastPredictionAt)} · {app.activity.points.toLocaleString("en-US")} points · {app.activity.verifiedReferrals} verified referrals
            </p>
            <button type="button" className="secondary-button" onClick={() => setOpen(open === app.wallet ? null : app.wallet)}>
              {open === app.wallet ? "Hide answers" : "Show answers"}
            </button>{" "}
            <button type="button" className="primary-button" disabled={busy}
              onClick={() => void run(() => decideAmbassadorApplication(address, signMessage, app.wallet, "APPROVE"), "Approved. Their 30-day trial has started.", "The application could not be approved.")}>
              Approve
            </button>{" "}
            <button type="button" className="secondary-button" disabled={busy}
              onClick={() => void run(() => decideAmbassadorApplication(address, signMessage, app.wallet, "DECLINE"), "Declined. They can apply again in 30 days.", "The application could not be declined.")}>
              Decline
            </button>
            {open === app.wallet && (
              <dl>
                {Object.entries(app.answers).map(([key, value]) => (
                  <div key={key}><dt>{key}</dt><dd>{Array.isArray(value) ? value.join(", ") : value === true ? "Yes" : String(value)}</dd></div>
                ))}
              </dl>
            )}
          </div>
        ))}
      </section>

      <section className="account-record-section">
        <h2>Content waiting for review ({(content ?? []).length})</h2>
        <p>Approving adds the points you choose (1 to 100). Content never earns a fee share.</p>
        {(content ?? []).map((item) => (
          <div key={item.id} style={{ padding: "6px 0" }}>
            <a href={item.url} target="_blank" rel="noopener noreferrer nofollow">{item.note || item.url}</a> · {item.username ?? shortWallet(item.wallet)} · {lagosDate(item.submittedAt)}{" "}
            <input style={{ ...field, width: 80 }} inputMode="numeric" placeholder="Points" aria-label="Points"
              value={points[item.id] ?? "10"} onChange={(event) => setPoints({ ...points, [item.id]: event.target.value })} />{" "}
            <button type="button" className="primary-button" disabled={busy}
              onClick={() => void run(() => decideAmbassadorContent(address, signMessage, { id: item.id, decision: "APPROVE", points: Number(points[item.id] ?? "10") }), "Content approved.", "The content could not be approved.")}>
              Approve
            </button>{" "}
            <button type="button" className="secondary-button" disabled={busy}
              onClick={() => void run(() => decideAmbassadorContent(address, signMessage, { id: item.id, decision: "DECLINE" }), "Content declined.", "The content could not be declined.")}>
              Decline
            </button>
          </div>
        ))}
      </section>

      <section className="account-record-section">
        <h2>Abuse</h2>
        <p>Flag a referral to cancel its held points and its fee share. Remove an ambassador for funded wallets or linked devices: their place ends and all their points are wiped.</p>
        <div className="ambassadors-form">
          <input style={field} placeholder="Referred wallet (0x…)" value={flagWallet} onChange={(event) => setFlagWallet(event.target.value)} aria-label="Referred wallet" />
          <input style={field} placeholder="Reason" maxLength={200} value={flagReason} onChange={(event) => setFlagReason(event.target.value)} aria-label="Reason for the flag" />
          <button type="button" className="secondary-button" disabled={busy || !/^0x[0-9a-fA-F]{40}$/.test(flagWallet.trim()) || !flagReason.trim()}
            onClick={() => void run(async () => { await flagAmbassadorReferral(address, signMessage, { invitedWallet: flagWallet.trim(), reason: flagReason }); setFlagWallet(""); setFlagReason(""); }, "Referral flagged.", "The referral could not be flagged.")}>
            Flag referral
          </button>
        </div>
        <div className="ambassadors-form">
          <input style={field} placeholder="Ambassador wallet (0x…)" value={abuseWallet} onChange={(event) => setAbuseWallet(event.target.value)} aria-label="Ambassador wallet" />
          <input style={field} placeholder="Reason" maxLength={200} value={abuseReason} onChange={(event) => setAbuseReason(event.target.value)} aria-label="Reason for the removal" />
          <button type="button" className="secondary-button" disabled={busy || !/^0x[0-9a-fA-F]{40}$/.test(abuseWallet.trim()) || !abuseReason.trim()}
            onClick={() => {
              if (!window.confirm("Remove this ambassador and wipe all their points? This can't be undone from here.")) return;
              void run(async () => { await removeAmbassadorForAbuse(address, signMessage, { wallet: abuseWallet.trim(), reason: abuseReason }); setAbuseWallet(""); setAbuseReason(""); }, "Ambassador removed and points wiped.", "The ambassador could not be removed.");
            }}>
            Remove and wipe points
          </button>
        </div>
      </section>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
