import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Repeat, RefreshCw, Square, X } from "lucide-react";
import {
  decideReleaseSchedule,
  getMyReleaseSchedules,
  getReleaseEvents,
  getReleaseSchedulesForReview,
  submitReleaseSchedule,
  type ReleaseEventOption,
  type ReleaseSchedule,
} from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";

type Props = {
  address: string;
  signMessage: (message: string) => Promise<string>;
  /** "submit": a Regional creator sets schedules. "review": the owner approves, rejects or stops them, and can set one. */
  mode: "submit" | "review";
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATUS_LABEL: Record<ReleaseSchedule["status"], string> = {
  PENDING: "WAITING FOR OWNER", APPROVED: "RUNNING", REJECTED: "REJECTED", STOPPED: "STOPPED",
};

function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${tail}`;
}

export function describeSchedule(schedule: Pick<ReleaseSchedule, "kind" | "weekday" | "monthDay" | "timeLagos">): string {
  return schedule.kind === "WEEKLY"
    ? `Every ${WEEKDAYS[schedule.weekday ?? 0]} at ${schedule.timeLagos} (Lagos time)`
    : `Every month on the ${ordinal(schedule.monthDay ?? 1)} at ${schedule.timeLagos} (Lagos time)`;
}

const field: React.CSSProperties = {
  width: "100%", padding: "10px 12px", border: "1px solid #1D6675", borderRadius: 10,
  background: "#071A24", color: "#F2FCFF", font: "inherit",
};
const label: React.CSSProperties = { display: "grid", gap: 6, color: "#8DA9B3", fontSize: 13 };

/**
 * Repeating release schedules: for official figures published on a fixed rhythm (CBN reserves every Friday, Kenya's
 * fuel review on the 14th). Set once with the publisher's page, approved once by the owner; the bot then opens a
 * market before every occurrence until the owner stops it.
 */
export default function ReleaseSchedulesPanel({ address, signMessage, mode }: Props) {
  const [events, setEvents] = useState<ReleaseEventOption[]>([]);
  const [rows, setRows] = useState<ReleaseSchedule[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [event, setEvent] = useState("");
  const [kind, setKind] = useState<"WEEKLY" | "MONTHLY">("WEEKLY");
  const [weekday, setWeekday] = useState(5);
  const [monthDay, setMonthDay] = useState(14);
  const [timeLagos, setTimeLagos] = useState("17:00");
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});

  const repeatable = events.filter((item) => item.canRepeat !== false && !item.needsObservationDate);
  const selected = repeatable.find((item) => item.event === event);

  const load = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      // One sign-in, then both reads (in parallel they raced: the list was sent before the session existed).
      const eventList = await getReleaseEvents(address, signMessage);
      const list = await (mode === "review" ? getReleaseSchedulesForReview(address, signMessage) : getMyReleaseSchedules(address, signMessage));
      setEvents(eventList.events);
      const first = eventList.events.find((item) => item.canRepeat !== false && !item.needsObservationDate);
      setEvent((current) => current || first?.event || "");
      setRows(list.schedules);
      setLoaded(true);
    } catch (err) {
      setError(friendlyError(err, "Schedules could not be loaded."));
    } finally {
      setBusy(false);
    }
  }, [address, signMessage, mode]);

  useEffect(() => { if (mode === "review") void load(); }, [load, mode]);

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setError("");
    setNotice("");
    if (!event || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeLagos) || !source.trim()) {
      setError("Choose the event, how often, the time (HH:MM, Lagos time) and the official link.");
      return;
    }
    setBusy(true);
    try {
      const result = await submitReleaseSchedule({
        event, kind, timeLagos, source: source.trim(),
        ...(kind === "WEEKLY" ? { weekday } : { monthDay }),
        ...(note.trim() ? { note: note.trim() } : {}),
      }, address, signMessage);
      setNotice(result.message);
      setRows((current) => [result.schedule, ...current]);
      setSource(""); setNote("");
    } catch (err) {
      setError(friendlyError(err, "The schedule could not be submitted."));
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, status: "APPROVED" | "REJECTED" | "STOPPED") {
    setError("");
    setNotice("");
    const reason = rejectNotes[id]?.trim();
    if (status === "REJECTED" && !reason) {
      setError("Type a short reason before rejecting, so the submitter can fix it.");
      return;
    }
    setBusy(true);
    try {
      const result = await decideReleaseSchedule(id, status, reason, address, signMessage);
      setRows((current) => current.map((row) => (row.id === id ? result.schedule : row)));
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
          <span className="eyebrow"><Repeat size={14} /> REPEATING SCHEDULES</span>
          <h2>{mode === "review" ? "Approve repeating schedules" : "Set a repeating schedule"}</h2>
        </div>
      </header>

      <div className="account-summary-card">
        <p>
          For figures published on a fixed rhythm, such as CBN reserves every Friday or Kenya's fuel price review on the
          14th. Set the schedule once, with the publisher's own page that shows the rhythm. {mode === "submit"
            ? "The owner approves it once; from then on the bot opens a market before every release, until the owner stops it."
            : "Approve it once and the bot opens a market before every release. Stop it any time; markets already open stay open."}
        </p>
        <p>Use a time just after the figure is usually published. Times are <strong>Lagos time</strong>.</p>
      </div>

      <div className="proposal-actions">
        <button className="secondary-button" type="button" onClick={() => void load()} disabled={busy}>
          <RefreshCw size={16} /> {loaded ? "Refresh" : "Load schedules"}
        </button>
      </div>

      {notice && <p className="wallet-message" role="status">{notice}</p>}
      {error && <p className="wallet-message" role="alert">{error}</p>}

      {loaded && repeatable.length > 0 && (
        <form className="account-summary-card" onSubmit={(formEvent) => void submit(formEvent)} style={{ display: "grid", gap: 12 }}>
          <label style={label}>
            Event
            <select style={field} value={event} onChange={(changeEvent) => setEvent(changeEvent.target.value)}>
              {repeatable.map((item) => <option key={item.event} value={item.event}>{item.event}</option>)}
            </select>
          </label>
          <label style={label}>
            How often
            <select style={field} value={kind} onChange={(changeEvent) => setKind(changeEvent.target.value as "WEEKLY" | "MONTHLY")}>
              <option value="WEEKLY">Every week</option>
              <option value="MONTHLY">Every month</option>
            </select>
          </label>
          {kind === "WEEKLY" ? (
            <label style={label}>
              Day of the week
              <select style={field} value={weekday} onChange={(changeEvent) => setWeekday(Number(changeEvent.target.value))}>
                {WEEKDAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}
              </select>
            </label>
          ) : (
            <label style={label}>
              Day of the month (1 to 28)
              <input style={field} type="number" min={1} max={28} value={monthDay} onChange={(changeEvent) => setMonthDay(Number(changeEvent.target.value))} required />
            </label>
          )}
          <label style={label}>
            Time (Lagos time)
            <input style={field} type="time" value={timeLagos} onChange={(changeEvent) => setTimeLagos(changeEvent.target.value)} required />
          </label>
          <label style={label}>
            Official link {selected ? `(on ${selected.officialSites.join(" or ")})` : ""}
            <input style={field} type="url" value={source} maxLength={500} placeholder="https://" onChange={(changeEvent) => setSource(changeEvent.target.value)} required />
          </label>
          <label style={label}>
            Note for the owner (optional)
            <input style={field} value={note} maxLength={300} onChange={(changeEvent) => setNote(changeEvent.target.value)} />
          </label>
          <p style={{ margin: 0, color: "#8DA9B3", fontSize: 13 }}>{describeSchedule({ kind, weekday, monthDay, timeLagos })}</p>
          <button className="primary-button" type="submit" disabled={busy}>
            <Repeat size={16} /> {busy ? "Submitting..." : "Submit schedule for approval"}
          </button>
        </form>
      )}

      {loaded && rows.length === 0 && (
        <div className="empty-state"><h3>No schedules yet</h3><p>{mode === "review" ? "Submitted schedules will appear here for approval." : "Your schedules and the owner's decisions will appear here."}</p></div>
      )}

      {rows.length > 0 && (
        <div className="market-grid my-proposal-grid">
          {rows.map((row) => (
            <article className="market-card" key={row.id}>
              <div className="market-card-top">
                <span className="market-category">{row.event}</span>
                <span className={`market-status proposal-status proposal-status-${row.status === "APPROVED" ? "approved" : row.status.toLowerCase()}`}>{STATUS_LABEL[row.status]}</span>
              </div>
              <h3>{describeSchedule(row)}</h3>
              <div className="market-meta"><span>Source</span><span><a href={row.source} target="_blank" rel="noopener noreferrer">official page</a></span></div>
              {row.note && <p className="market-description">{row.note}</p>}
              {mode === "review" && <div className="market-meta"><span>Submitted by</span><span>{row.submittedBy.slice(0, 6)}…{row.submittedBy.slice(-4)}</span></div>}
              {(row.status === "REJECTED" || row.status === "STOPPED") && row.reviewNote && (
                <div className="proposal-review-note" role="status"><strong>{row.status === "REJECTED" ? "Rejected" : "Stopped"}</strong><p>{row.reviewNote}</p></div>
              )}
              {mode === "review" && row.status === "PENDING" && (
                <div className="hero-actions admin-proposal-actions" style={{ display: "grid", gap: 8 }}>
                  <button className="primary-button" type="button" disabled={busy} onClick={() => void decide(row.id, "APPROVED")}>
                    <Check size={16} /> Approve
                  </button>
                  <input style={field} placeholder="Reason, if rejecting" maxLength={300} value={rejectNotes[row.id] ?? ""}
                    onChange={(changeEvent) => setRejectNotes((current) => ({ ...current, [row.id]: changeEvent.target.value }))} />
                  <button className="text-action" type="button" disabled={busy} onClick={() => void decide(row.id, "REJECTED")}>
                    <X size={16} /> Reject
                  </button>
                </div>
              )}
              {mode === "review" && row.status === "APPROVED" && (
                <button className="text-action" type="button" disabled={busy} onClick={() => void decide(row.id, "STOPPED")}>
                  <Square size={16} /> Stop schedule
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
