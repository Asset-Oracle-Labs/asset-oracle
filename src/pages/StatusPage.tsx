import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, ExternalLink, XCircle } from "lucide-react";
import { NETWORK } from "../config/network";
import { getPublicStatus } from "../markets/marketApi";
import { durationText } from "../utils/trackRecord";
import "./sitePages.css";
import "./milestone4Pages.css";

const explorerTx = (hash: string) => `${NETWORK.explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
const ago = (iso: string | null | undefined) => {
  if (!iso) return "Not yet";
  const seconds = (Date.now() - Date.parse(iso)) / 1000;
  return seconds < 60 ? "Just now" : `${durationText(seconds)} ago`;
};

function Light({ ok, label }: { ok: boolean | null; label: string }) {
  return (
    <span className={`status-light ${ok === null ? "unknown" : ok ? "ok" : "bad"}`}>
      {ok === false ? <XCircle size={16} aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />} {label}
    </span>
  );
}

/** Milestone 4: is everything running? Server, bot jobs, last settlement and last validator vote. */
export default function StatusPage() {
  const status = useQuery({ queryKey: ["public-status"], queryFn: getPublicStatus, refetchInterval: 60_000, retry: 1 });
  const data = status.data;
  const serverOk = status.isError ? false : data ? data.server.ok && data.server.database : null;
  return (
    <section className="page-section terms-page m4-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Activity size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · STATUS</span>
        <h1>System status.</h1>
        <p>Live health of the server, the bot and on-chain settlement. Refreshes every minute.</p>
      </div>

      <div className="m4-cards">
        <article className="m4-card">
          <span className="m4-label">Server</span>
          <Light ok={serverOk} label={serverOk === null ? "Checking…" : serverOk ? "Running" : "Not reachable"} />
          {data?.server.uptimeSeconds !== undefined && <p>Up for {durationText(data.server.uptimeSeconds)}</p>}
        </article>
        <article className="m4-card">
          <span className="m4-label">Bot</span>
          <Light ok={data ? data.bot.ok : null} label={!data ? "Checking…" : data.bot.ok === null ? "No runs yet" : data.bot.ok ? "Working" : "Needs attention"} />
          {data && <p>Last activity {ago(data.bot.lastActivityAt)}</p>}
        </article>
        <article className="m4-card">
          <span className="m4-label">Last market settled</span>
          <strong>{ago(data?.chain.lastSettledAt)}</strong>
          {data?.chain.lastSettledTx && <a href={explorerTx(data.chain.lastSettledTx)} target="_blank" rel="noreferrer">Transaction <ExternalLink size={12} aria-hidden="true" /></a>}
        </article>
        <article className="m4-card">
          <span className="m4-label">Last validator vote</span>
          <strong>{ago(data?.chain.lastVoteAt)}</strong>
          {data?.chain.lastVoteTx && <a href={explorerTx(data.chain.lastVoteTx)} target="_blank" rel="noreferrer">Transaction <ExternalLink size={12} aria-hidden="true" /></a>}
        </article>
      </div>

      {data && data.bot.jobs.length > 0 && (
        <section className="m4-list" aria-label="Bot jobs">
          <h2>Bot jobs</h2>
          <ul>
            {data.bot.jobs.map((job) => (
              <li key={job.job}>
                <span>{job.job}</span>
                <Light ok={job.ok && !job.late} label={!job.ok ? "Last run failed" : job.late ? "Late" : `OK · ${ago(job.lastSuccessAt)}`} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {data && <p className="m4-note">Checked {new Date(data.checkedAt).toLocaleString()} · {data.network}</p>}
    </section>
  );
}
