import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "./RangeCard.css";
import { shortTimeLeft, type LadderRow, type RangeAsset } from "../utils/rangeCards";

function useNow(targetMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const left = targetMs - now;
    if (!Number.isFinite(left) || left <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), 60_000 - (now % 60_000));
    return () => clearTimeout(timer);
  }, [targetMs, now]);
  return now;
}

/**
 * One weekly range set (owner's redesign, 11 Dec 2026): the asset's logo and name on top, then a price ladder where
 * every level is its own YES/NO market. Tapping a level opens it, or its verification page once settled.
 */
export default function RangeCard<T extends { id: string }>({ asset, logo, question, closesAt, settled, stats, rows, source, onOpen }: {
  asset: RangeAsset;
  logo: ReactNode;
  question: string;
  closesAt: string;
  settled: boolean;
  stats: { label: string; value: string }[];
  rows: LadderRow<T>[];
  source: string;
  onOpen: (market: T) => void;
}) {
  const closeMs = Date.parse(closesAt);
  const left = shortTimeLeft(closeMs, useNow(closeMs));
  const status = settled ? "Settled" : left ?? "Closed";
  return (
    <article className={`range-card${settled ? " is-settled" : ""}`} style={{ "--range-accent": asset.accent } as CSSProperties}
      aria-label={`${asset.name} weekly range: ${question}`}>
      <header className="range-card-head">
        <span className="range-card-logo">{logo}</span>
        <span className="range-card-name">
          <strong>{asset.name}</strong>
          <span>{asset.ticker} · Weekly range</span>
        </span>
        <span className={`range-card-status${settled || !left ? " is-done" : ""}`}>{status}</span>
      </header>
      <p className="range-card-question">{question}</p>
      {stats.length > 0 && (
        <dl className="range-card-stats">
          {stats.map((stat) => (
            <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>
          ))}
        </dl>
      )}
      <ul className="range-card-ladder">
        {rows.map((row, index) => row.kind === "line" ? (
          <li key={`line-${index}`} className="range-card-line" aria-hidden="true"><span>{row.text}</span></li>
        ) : (
          <li key={row.market.id}>
            <button type="button" className={`range-card-level${row.result === "YES" ? " is-yes" : ""}`} onClick={() => onOpen(row.market)}
              aria-label={settled ? `${row.label}: ${row.result ?? "result pending"}` : `${row.label}: ${row.percent ?? 0}% on YES`}>
              <span className="range-card-level-label">{row.label}</span>
              <span className="range-card-bar" aria-hidden="true">
                {/* No bets yet: an empty bar, not a sliver that looks like a share. */}
                {(settled || row.percent !== null) && <span style={{ width: settled ? "100%" : `${Math.max(3, Math.min(100, row.percent ?? 0))}%` }} />}
              </span>
              <span className="range-card-level-value">{settled ? row.result ?? "–" : row.percent === null ? "–" : `${row.percent}%`}</span>
            </button>
          </li>
        ))}
      </ul>
      <footer className="range-card-foot">
        <span>{settled ? "Tap a level to see its proof" : "Tap a level to pick YES or NO"}</span>
        {source && <span>{source}</span>}
      </footer>
    </article>
  );
}

/** A logo picture that falls back to the ticker when it fails to load. */
export function RangeLogoImage({ src, fallback }: { src: string; fallback: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="range-card-ticker-badge">{fallback}</span>;
  return <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
