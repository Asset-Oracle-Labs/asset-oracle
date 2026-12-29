import type { ReactElement } from "react";
import { Activity, CloudRain, Droplet, Globe, ThermometerSun, Trophy, Waves, Wind } from "lucide-react";
import { regionalSceneLabel, type RegionalScene } from "../utils/regionalScene";
import { releaseHost } from "../utils/officialReleases";
import type { RegionalReading } from "../markets/marketApi";
import { formatNumber } from "../utils/intlCache";

/**
 * Regional market card (owner-approved samples, 5 Dec 2026, "exactly like this"): the type and place, the question,
 * the latest reading against the market's line, and the YES / NO split.
 */
type CardMarket = Parameters<typeof regionalSceneLabel>[0] & { question: string; oddsYes?: number | null };

const ICONS: Record<RegionalScene, ReactElement> = {
  rain: <CloudRain size={15} />, heat: <ThermometerSun size={15} />, air: <Wind size={15} />, waves: <Waves size={15} />,
  river: <Droplet size={15} />, quake: <Activity size={15} />, wiki: <Globe size={15} />, award: <Trophy size={15} />,
};


/** Each type's own picture, drawn large and faint in the card's corner (simple original drawings). */
const ART: Record<RegionalScene, ReactElement> = {
  rain: <g><path d="M30 52a22 22 0 0 1 42-9 17 17 0 1 1 6 33H34a15 15 0 0 1-4-24z" /><g strokeWidth="5" strokeLinecap="round" fill="none" stroke="currentColor"><path d="M44 84l-5 13" /><path d="M60 84l-5 13" /><path d="M76 84l-5 13" /></g></g>,
  heat: <g><circle cx="62" cy="52" r="20" /><g strokeWidth="5" strokeLinecap="round" stroke="currentColor">{[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => { const r = (angle * Math.PI) / 180; return <line key={angle} x1={62 + Math.cos(r) * 28} y1={52 + Math.sin(r) * 28} x2={62 + Math.cos(r) * 38} y2={52 + Math.sin(r) * 38} />; })}</g></g>,
  air: <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"><path d="M20 40h52a12 12 0 1 0-12-12" /><path d="M14 58h74a12 12 0 1 1-12 12" /><path d="M26 76h34" /></g>,
  waves: <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"><path d="M10 50q12-14 24 0t24 0 24 0 24 0" /><path d="M10 72q12-14 24 0t24 0 24 0 24 0" /></g>,
  river: <g><path d="M58 18c14 18 24 30 24 44a24 24 0 0 1-48 0c0-14 10-26 24-44z" /><path d="M6 92q18-10 36 0t36 0 36 0" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></g>,
  quake: <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 60h22l8-26 12 52 12-62 10 50 8-14h30" /></g>,
  wiki: <g fill="none" stroke="currentColor" strokeWidth="5"><circle cx="62" cy="54" r="36" /><ellipse cx="62" cy="54" rx="15" ry="36" /><path d="M26 54h72M32 36h60M32 72h60" /></g>,
  award: <g><path d="M34 16h56v22a28 28 0 0 1-56 0z" /><g fill="none" stroke="currentColor" strokeWidth="5"><path d="M34 24H22a12 12 0 0 0 14 18M90 24h12a12 12 0 0 1-14 18" /></g><rect x="56" y="64" width="12" height="18" /><rect x="40" y="82" width="44" height="12" rx="3" /><path d="M96 50v28a8 8 0 1 1-5-7V52l14-4v6z" /></g>,
};

const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
const num = (value: number, digits = 0) => formatNumber(value, undefined, { maximumFractionDigits: digits });
const page = (article?: string) => (article ?? "").replace(/_/g, " ");
const daysLeft = (endDate?: string) => {
  if (!endDate) return null;
  const days = Math.ceil((Date.parse(`${endDate}T23:59:59Z`) - Date.now()) / 86_400_000);
  return days > 0 ? `${days} day${days === 1 ? "" : "s"} left` : "last day";
};

function Track({ fill, max, line, color }: { fill: number | null; max: number; line?: number; color: string }) {
  return (
    <div className="rc-track">
      {fill !== null && <div className="rc-fill" style={{ width: pct(fill, max), background: color }} />}
      {line !== undefined && <div className="rc-line" style={{ left: pct(line, max) }} />}
    </div>
  );
}

function Visual({ scene, reading, market }: { scene: RegionalScene; reading?: RegionalReading; market: CardMarket }) {
  // Awards have no live reading: the card says which award it is and what YES means.
  if (scene === "award") {
    const host = releaseHost(market.resolutionRule?.query?.officialUrl);
    return <div className="rc-sub">Yes if it wins{host ? ` · result on ${host}` : ""}</div>;
  }
  // Until the first reading arrives there is no line to draw against: say so instead of showing zeros.
  if (!reading) return <div className="rc-sub rc-waiting">Live reading on its way…</div>;
  const line = reading?.line ?? 0;
  const value = reading?.value ?? null;
  const soon = <span>Reading soon</span>;
  switch (scene) {
    case "rain": {
      const max = Math.max(line * 2, (value ?? 0) * 1.1, 1);
      return (<>
        <div className="rc-sub">{value === null ? soon : <>Forecast {num(value, 1)} mm{reading?.chance != null ? ` · ${reading.chance}% chance` : ""}</>}</div>
        <Track fill={value} max={max} line={line} color="#3BA7FF" />
        <div className="rc-sub rc-ends"><span>0 mm</span><span>Line {num(line, 1)} mm · {num(max, 0)} mm</span></div>
      </>);
    }
    case "heat": {
      const low = line - 15, span = 20;
      const height = value === null ? 0 : Math.max(4, Math.min(100, ((value - low) / span) * 100));
      return (
        <div className="rc-heat">
          <div className="rc-thermo"><div style={{ height: `${height}%` }} /><span style={{ bottom: "75%" }} /></div>
          <div><div className="rc-big" style={{ color: "#FF8A3D" }}>{value === null ? "–" : `${num(value)}°C`}</div><div className="rc-sub">Forecast high · line {num(line, 1)}°C</div></div>
        </div>
      );
    }
    case "air": {
      const max = Math.max(line * 2, (value ?? 0) * 1.2, 1);
      return (<>
        <div className="rc-track rc-air"><div className="rc-line" style={{ left: pct(line, max) }} />{value !== null && <div className="rc-dot" style={{ left: pct(value, max) }} />}</div>
        <div className="rc-sub rc-ends"><span>Good</span><span>Bad</span></div>
        <div className="rc-sub">{value === null ? soon : <>PM2.5 now {num(value)} · usual {num(line)}</>}</div>
      </>);
    }
    case "waves": {
      const max = Math.max(line * 1.6, (value ?? 0) * 1.2, 0.5);
      const top = 58 - ((value ?? 0) / max) * 50, lineY = 58 - (line / max) * 50;
      const crest = `M0 ${top} ` + Array.from({ length: 8 }, (_, i) => `Q${i * 40 + 20} ${top - 12} ${i * 40 + 40} ${top}`).join(" ") + " V60 H0Z";
      return (
        <svg viewBox="0 0 320 60" width="100%" height="60" aria-hidden="true">
          {value !== null && <path d={crest} fill="#3BA7FF" opacity=".6" />}
          <line x1="0" y1={lineY} x2="320" y2={lineY} stroke="#fff" strokeDasharray="4 4" />
          <text x="4" y={Math.max(11, lineY - 5)} fill="#E8F6F8" fontSize="11">Line {num(line, 1)} m</text>
          <text x="316" y="54" fill={value === null ? "#8DA9B3" : "#04181D"} fontSize="11" textAnchor="end">{value === null ? "Reading soon" : `Now ${num(value, 1)} m`}</text>
        </svg>
      );
    }
    case "river": {
      const max = Math.max(line * 2, (value ?? 0) * 1.1, 1);
      const change = value === null || line <= 0 ? null : Math.round(((value - line) / line) * 100);
      return (<>
        <div className="rc-sub">{value === null ? soon : <>Flow {num(value)} m³/s · usual {num(line)}</>}</div>
        <Track fill={value} max={max} line={line} color="#2EE6C8" />
        {change !== null && <div className="rc-sub">{change >= 0 ? `Above usual by ${change}%` : `Below usual by ${-change}%`}</div>}
      </>);
    }
    case "quake": {
      const needs = reading?.comparison === "ABOVE" ? Math.floor(line) + 1 : Math.max(1, Math.ceil(line));
      const shown = Math.min(needs, 10);
      const count = value ?? 0;
      return (<>
        <div className="rc-dots">{Array.from({ length: shown }, (_, i) => <span key={i} className={i < count ? "is-hit" : i === shown - 1 ? "is-goal" : ""} />)}</div>
        <div className="rc-sub">{value === null ? soon : <>{num(count)} so far · needs {needs}{daysLeft(reading?.endDate) ? ` · ${daysLeft(reading?.endDate)}` : ""}</>}</div>
      </>);
    }
    case "wiki": {
      if (reading?.versusArticle) {
        const a = value ?? 0, b = reading.versusValue ?? 0, max = Math.max(a, b, 1) * 1.3;
        if (value === null && reading.versusValue == null) return <div className="rc-sub">Views start counting soon · {page(reading.article)} vs {page(reading.versusArticle)}</div>;
        return (<>
          <div className="rc-sub">{page(reading.article)} {value === null ? "–" : num(a)}</div>
          <Track fill={value === null ? null : a} max={max} color="#2EE6C8" />
          <div className="rc-sub">{page(reading.versusArticle)} {reading.versusValue == null ? "–" : num(b)}</div>
          <Track fill={reading.versusValue ?? null} max={max} color="#8E7CFF" />
        </>);
      }
      const max = Math.max(line * 1.3, (value ?? 0) * 1.1, 1);
      return (<>
        <div className="rc-sub">{value === null ? soon : <>{page(reading?.article)} {num(value)} views</>}</div>
        <Track fill={value} max={max} line={line} color="#2EE6C8" />
        <div className="rc-sub">Line {num(line)} views</div>
      </>);
    }
  }
}

export default function RegionalCard({ scene, market, reading, status, closes, onPick }: { scene: RegionalScene; market: CardMarket; reading?: RegionalReading; status?: string; closes?: string; onPick?: (side: "yes" | "no") => void }) {
  const yes = market.oddsYes;
  return (<>
    <svg className="rc-art" viewBox="0 0 124 110" aria-hidden="true" fill="currentColor">{ART[scene]}</svg>
    <div className="rc-type"><span className="rc-icon">{ICONS[scene]}</span><span className="rc-type-name">{regionalSceneLabel(market, scene)}</span>{status && <span className={`market-status market-status-${status.toLowerCase()}`}>{status}</span>}</div>
    <div className="rc-q">{market.question}</div>
    <Visual scene={scene} reading={reading} market={market} />
    <div className="rc-yn">
      {(["yes", "no"] as const).map((side) => {
        const label = `${side === "yes" ? "Yes" : "No"}${yes != null ? ` ${side === "yes" ? yes : 100 - yes}%` : ""}`;
        // Open markets: YES / NO open the market with that side picked. Closed ones just show the split.
        return onPick
          ? <button key={side} type="button" className={`rc-${side}`} aria-label={`Pick ${side.toUpperCase()}: ${market.question}`}
              onClick={(event) => { event.stopPropagation(); onPick(side); }} onKeyDown={(event) => event.stopPropagation()}>{label}</button>
          : <span key={side} className={`rc-${side}`}>{label}</span>;
      })}
    </div>
    {closes && <div className="rc-sub rc-closes">{closes}</div>}
  </>);
}
