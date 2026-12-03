import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarPlus, Check, RefreshCw, X } from "lucide-react";
import {
  decideReleaseDate,
  getMyReleaseDates,
  getReleaseDatesForReview,
  getReleaseEvents,
  submitReleaseDate,
  type ReleaseEventOption,
  type ReleaseSubmission,
} from "../markets/marketApi";
import { formatDate } from "../utils/format";
import { friendlyError } from "../utils/friendlyError";

type Props = {
  address: string;
  signMessage: (message: string) => Promise<string>;
  /** "submit": a Regional creator's form and own dates. "review": the owner approves or rejects, and can submit. */
  mode: "submit" | "review";
};

const STATUS_LABEL: Record<ReleaseSubmission["status"], string> = {
  PENDING: "WAITING FOR OWNER",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
};

/** A date and time typed in Lagos time (UTC+1, no daylight saving) as a UTC ISO string. */
function lagosToUtcIso(value: string): string {
  const ms = Date.parse(`${value}:00+01:00`);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
}

const field: React.CSSProperties = {
  width: "100%", padding: "10px 12px", border: "1px solid #1D6675", borderRadius: 10,
  background: "#071A24", color: "#F2FCFF", font: "inherit",
};
const label: React.CSSProperties = { display: "grid", gap: 6, color: "#8DA9B3", fontSize: 13 };

/**
 * Release dates for the official calendar (CBN MPC decisions, NBS/GSS/KNBS/Stats SA CPI releases, ...). A submitted
 * date, with a link to the publisher's own announcement, waits for the owner wallet's approval; approved dates make
 * the bot open the matching market before the release.
 */
export default function ReleaseDatesPanel({ address, signMessage, mode }: Props) {
  const [events, setEvents] = useState<ReleaseEventOption[]>([]);
  const [rows, setRows] = useState<ReleaseSubmission[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [event, setEvent] = useState("");
  const [at, setAt] = useState("");
  const [period, setPeriod] = useState("");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [observationDate, setObservationDate] = useState("");
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  const selected = events.find((item) => item.event === event);

  const load = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      // One sign-in, then both reads (in parallel they raced: the list was sent before the session existed).
      const eventList = await getReleaseEvents(address, signMessage);
      const list = await (mode === "review" ? getReleaseDatesForReview(address, signMessage) : getMyReleaseDates(address, signMessage));
      setEvents(eventList.events);
      setEvent((current) => current || eventList.events[0]?.event || "");
      setRows(list.submissions);
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "Release dates could not be loaded."));
    } finally {
      setBusy(false);
    }
  }, [address, signMessage, mode]);

  useEffect(() => { if (mode === "review") void load(); }, [load, mode]);

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setError("");
    setNotice("");
    const utc = lagosToUtcIso(at);
    if (!event || !utc || period.trim().length < 3 || !source.trim()) {
      setError("Choose the event, the release date and time, what it covers, and the official link.");
      return;
    }
    setBusy(true);
    try {
      const result = await submitReleaseDate({
        event, at: utc, period: period.trim(), source: source.trim(),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(selected?.needsObservationDate && observationDate ? { observationDate } : {}),
      }, address, signMessage);
      setNotice(result.message);
      setRows((current) => [result.submission, ...current]);
      setAt(""); setPeriod(""); setSource(""); setNote(""); setObservationDate("");
    } catch (err) {
      setError(friendlyError(err, "The date could not be submitted."));
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, status: "APPROVED" | "REJECTED") {
    setError("");
    setNotice("");
    const reason = rejectNotes[id]?.trim();
    if (status === "REJECTED" && !reason) {
      setError("Type a short reason before rejecting, so the submitter can fix it.");
      return;
    }
    setBusy(true);
    try {
      const result = await decideReleaseDate(id, status, reason, address, signMessage);
      setRows((current) => current.map((row) => (row.id === id ? result.submission : row)));
      setNotice(result.message);
    } catch (err) {
      setError(friendlyError(err, "The decision could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-section release-dates-panel">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><CalendarPlus size={14} /> RELEASE DATES</span>
          <h2>{mode === "review" ? "Approve one-off release dates" : "Submit one-off release dates"}</h2>
        </div>
      </header>

      <div className="account-summary-card">
        <p>
          Enter a release date only from the publisher's own announcement (a central bank's meeting notice or communique, a
          statistics office's release calendar), and paste that page's link. The link must be on the publisher's site. For
          figures on a fixed rhythm, set a repeating schedule above instead.
        </p>
        <p>
          If only the day is announced, use <strong>08:00 Lagos time</strong> that day, so the market closes before any
          possible release. {mode === "submit" ? "The owner approves each date before the bot uses it." : "Approved dates make the bot open the matching market up to 10 days before the release."}
        </p>
      </div>

      <div className="proposal-actions">
        <button className="secondary-button" type="button" onClick={() => void load()} disabled={busy}>
          <RefreshCw size={16} /> {loaded ? "Refresh" : "Load release dates"}
        </button>
      </div>

      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}

      {loaded && events.length > 0 && (
        <form className="account-summary-card" onSubmit={(formEvent) => void submit(formEvent)} style={{ display: "grid", gap: 12 }}>
          <label style={label}>
            Event
            <select style={field} value={event} onChange={(changeEvent) => setEvent(changeEvent.target.value)}>
              {events.map((item) => <option key={item.event} value={item.event}>{item.event}</option>)}
            </select>
          </label>
          <label style={label}>
            Release date and time (Lagos time)
            <input style={field} type="datetime-local" value={at} onChange={(changeEvent) => setAt(changeEvent.target.value)} required />
          </label>
          <label style={label}>
            What it covers (shown in the question), e.g. "November 2026" or "January 2027"
            <input style={field} value={period} maxLength={60} onChange={(changeEvent) => setPeriod(changeEvent.target.value)} required />
          </label>
          {selected?.needsObservationDate && (
            <label style={label}>
              Date the figure is filed under at FRED
              <input style={field} type="date" value={observationDate} onChange={(changeEvent) => setObservationDate(changeEvent.target.value)} required />
            </label>
          )}
          <label style={label}>
            Official link {selected ? `(on ${selected.officialSites.join(" or ")})` : ""}
            <input style={field} type="url" value={source} maxLength={500} placeholder="https://" onChange={(changeEvent) => setSource(changeEvent.target.value)} required />
          </label>
          <label style={label}>
            Note for the owner (optional)
            <input style={field} value={note} maxLength={300} onChange={(changeEvent) => setNote(changeEvent.target.value)} />
          </label>
          <button className="primary-button" type="submit" disabled={busy}>
            <CalendarPlus size={16} /> {busy ? "Submitting..." : "Submit date for approval"}
          </button>
        </form>
      )}

      {loaded && rows.length === 0 && (
        <div className="empty-state"><h3>No release dates yet</h3><p>{mode === "review" ? "Submitted dates will appear here for approval." : "Your submitted dates and the owner's decisions will appear here."}</p></div>
      )}

      {rows.length > 0 && (
        <div className="market-grid my-proposal-grid">
          {rows.map((row) => (
            <article className="market-card" key={row.id}>
              <div className="market-card-top">
                <span className="market-category">{row.event}</span>
                <span className={`market-status proposal-status proposal-status-${row.status.toLowerCase()}`}>{STATUS_LABEL[row.status]}</span>
              </div>
              <h3>{row.period}</h3>
              <div className="market-meta"><span>Release</span><span>{formatDate(row.at)}</span></div>
              <div className="market-meta"><span>Source</span><span><a href={row.source} target="_blank" rel="noopener noreferrer">official page</a></span></div>
              {row.note && <p className="market-description">{row.note}</p>}
              {mode === "review" && <div className="market-meta"><span>Submitted by</span><span>{row.submittedBy.slice(0, 6)}…{row.submittedBy.slice(-4)}</span></div>}
              {row.status === "REJECTED" && row.reviewNote && (
                <div className="proposal-review-note" role="status"><strong>Rejected</strong><p>{row.reviewNote}</p></div>
              )}
              {mode === "review" && row.status === "PENDING" && (
                <div className="hero-actions admin-proposal-actions" style={{ display: "grid", gap: 8 }}>
                  <button className="primary-button" type="button" disabled={busy} onClick={() => void decide(row.id, "APPROVED")}>
                    <Check size={16} /> Approve
                  </button>
                  <input
                    style={field}
                    placeholder="Reason, if rejecting"
                    maxLength={300}
                    value={rejectNotes[row.id] ?? ""}
                    onChange={(changeEvent) => setRejectNotes((current) => ({ ...current, [row.id]: changeEvent.target.value }))}
                  />
                  <button className="text-action" type="button" disabled={busy} onClick={() => void decide(row.id, "REJECTED")}>
                    <X size={16} /> Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
