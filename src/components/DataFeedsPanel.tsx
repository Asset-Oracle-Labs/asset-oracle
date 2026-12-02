import { useMemo, useState } from "react";
import "./apiKeys.css";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import { API_BASE_URL } from "../config/env";
import BrandedSelect from "./BrandedSelect";

/**
 * Asset Oracle Data on the Developers page: try the Data API with your own key. The key is used only for these
 * requests and is never stored. Calls go through the main backend (/api/developer), the same as key management.
 */
const DATA_API_URL = ((import.meta.env.VITE_DEVELOPER_API_URL as string | undefined)?.trim().replace(/\/+$/, "")
  || `${API_BASE_URL}/api/developer`) + "/v1/data";

type Reading = { value: number; unit: string; observedAt: string; retrievedAt: string; provider: string; sourceUrl: string; fingerprint: string };
type Quality = { level: "ok" | "caution" | "stale" | "no_data"; notes?: string[] };
type Feed = { id: string; name: string; group: string; unit: string; provider: string; latest: Reading | null; quality?: Quality };

/** A short label for anything less than "ok" (older servers send no quality: nothing is shown). */
const QUALITY_LABEL: Record<string, string> = { caution: "Thin market", stale: "Stale", no_data: "No data yet" };
type SportResult = {
  matchId: number; competition: string; kickoff: string; homeTeam: string; awayTeam: string;
  homeScore: number; awayScore: number; finalHomeScore: number | null; finalAwayScore: number | null; decidedIn: string; fingerprint: string;
};

const ALL = "all";
const SPORT_OPTIONS = [{ value: "football", label: "Football" }, { value: "nba", label: "NBA" }];

function messageFor(status: number, body: { error?: string } | null): string {
  if (status === 401) return "That key was not accepted. Check it, or create a new one above.";
  if (status === 429) return "Your plan's request limit was reached. Try again later, or upgrade your plan.";
  return body?.error ?? `The Data API answered with an error (HTTP ${status}).`;
}

function formatValue(reading: Reading): string {
  const { value, unit } = reading;
  if (unit === "percent") return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;
  if (unit === "USD") {
    const digits = Math.abs(value) >= 1000 ? 0 : Math.abs(value) >= 1 ? 2 : 6;
    return `$${value.toLocaleString(undefined, { maximumFractionDigits: digits })}`;
  }
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${unit}`;
}

function when(iso: string): string {
  const time = Date.parse(iso);
  return Number.isFinite(time) ? new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function DataFeedsPanel() {
  const [apiKey, setApiKey] = useState("");
  const [tab, setTab] = useState<"feeds" | "sports">("feeds");
  const [feeds, setFeeds] = useState<Feed[] | null>(null);
  const [group, setGroup] = useState(ALL);
  const [sport, setSport] = useState("football");
  const [date, setDate] = useState(todayUtc());
  const [results, setResults] = useState<SportResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function get<T>(path: string): Promise<T | null> {
    const key = apiKey.trim();
    if (!key) {
      setError("Paste one of your API keys first.");
      return null;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${DATA_API_URL}${path}`, { headers: { "X-API-Key": key } });
      const body = await response.json().catch(() => null) as T & { error?: string } | null;
      if (!response.ok) {
        setError(messageFor(response.status, body));
        return null;
      }
      return body;
    } catch {
      setError("Could not reach the Data API. Check your connection and try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function loadFeeds() {
    const body = await get<{ feeds: Feed[] }>("/feeds");
    if (body) setFeeds(body.feeds);
  }

  async function loadResults() {
    const body = await get<{ results: SportResult[] }>(`/sports/${sport}/results?date=${encodeURIComponent(date)}`);
    if (body) setResults(body.results);
  }

  const groupOptions = useMemo(() => [
    { value: ALL, label: "All groups" },
    ...[...new Set((feeds ?? []).map((feed) => feed.group))].map((name) => ({ value: name, label: name })),
  ], [feeds]);
  const shownFeeds = (feeds ?? []).filter((feed) => group === ALL || feed.group === group);

  return (
    <div className="site-section api-keys-panel data-feeds-panel">
      <h2>Asset Oracle Data</h2>
      <p>Checked data for your app: crypto prices, stablecoin and regional token figures, African exchange rates, real-world assets, US economic releases and final football and NBA results. Every value carries its provider, its source link and a fingerprint you can check.</p>

      <div className="api-keys-create">
        <label htmlFor="data-api-key">Your API key</label>
        <input id="data-api-key" type="password" autoComplete="off" spellCheck={false} placeholder="Paste a key you created above" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
        <p className="site-note">Used only for the requests below and never saved. Each request counts towards your plan.</p>
      </div>

      <ResponsiveSectionTabs as="div" className="data-feeds-tabs" ariaLabel="Asset Oracle Data" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "feeds"} className={tab === "feeds" ? "is-active" : ""} onClick={() => setTab("feeds")}>Data feeds</button>
        <button type="button" role="tab" aria-selected={tab === "sports"} className={tab === "sports" ? "is-active" : ""} onClick={() => setTab("sports")}>Sports results</button>
      </ResponsiveSectionTabs>

      {tab === "feeds" ? (
        <>
          <div className="data-feeds-controls">
            <button className="primary-button" type="button" onClick={() => void loadFeeds()} disabled={busy}>{busy ? "Loading…" : feeds ? "Refresh feeds" : "Load feeds"}</button>
            {feeds && <BrandedSelect id="data-feed-group" ariaLabel="Feed group" value={group} options={groupOptions} onChange={setGroup} />}
          </div>
          {feeds && (shownFeeds.length === 0 ? <p className="site-note">No feeds in this group.</p> : (
            <ul className="api-keys-list">
              {shownFeeds.map((feed) => (
                <li key={feed.id}>
                  <div className="api-keys-row-main">
                    <strong>{feed.name}</strong>
                    <code>{feed.id}</code>
                  </div>
                  <div className="data-feed-value">{feed.latest ? formatValue(feed.latest) : "Waiting for the first reading"}</div>
                  <div className="api-keys-row-meta">
                    <span>{feed.group}</span>
                    <span>Provider: {feed.provider}</span>
                    {feed.latest && <span>Updated {when(feed.latest.retrievedAt)}</span>}
                    {feed.quality && QUALITY_LABEL[feed.quality.level] && (
                      <span className={`data-quality data-quality-${feed.quality.level}`} title={feed.quality.notes?.join(" ")}>{QUALITY_LABEL[feed.quality.level]}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ))}
        </>
      ) : (
        <>
          <div className="data-feeds-controls">
            <BrandedSelect id="data-sport" ariaLabel="Sport" value={sport} options={SPORT_OPTIONS} onChange={(value) => { setSport(value); setResults(null); }} />
            <input className="data-date-input" type="date" aria-label="Kickoff date (UTC)" value={date} max={todayUtc()} onChange={(event) => { setDate(event.target.value); setResults(null); }} />
            <button className="primary-button" type="button" onClick={() => void loadResults()} disabled={busy || !date}>{busy ? "Loading…" : "Load results"}</button>
          </div>
          {results && (results.length === 0 ? <p className="site-note">No final results for that date yet.</p> : (
            <ul className="api-keys-list">
              {results.map((result) => (
                <li key={result.matchId}>
                  <div className="api-keys-row-main">
                    <strong>{result.homeTeam} {result.homeScore}–{result.awayScore} {result.awayTeam}</strong>
                  </div>
                  <div className="api-keys-row-meta">
                    <span>{result.competition}</span>
                    <span>{when(result.kickoff)}</span>
                    {result.decidedIn !== "REGULAR" && result.decidedIn !== "FINAL" && result.finalHomeScore !== null && (
                      <span>After {result.decidedIn === "PENALTY_SHOOTOUT" ? "penalties" : "extra time"}: {result.finalHomeScore}–{result.finalAwayScore}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ))}
        </>
      )}

      {error && <p role="alert" className="api-keys-error">{error}</p>}
    </div>
  );
}
