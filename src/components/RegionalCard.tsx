import type { ReactElement } from "react";
import { Activity, CloudRain, Droplet, Flame, Globe, ThermometerSun, Waves, Wind } from "lucide-react";
import { regionalSceneLabel, type RegionalScene } from "../utils/regionalScene";
import type { RegionalReading } from "../markets/marketApi";

/**
 * Regional market card (owner-approved samples, 5 Dec 2026, "exactly like this"): the type and place, the question,
 * the latest reading against the market's line, and the YES / NO split.
 */
type CardMarket = Parameters<typeof regionalSceneLabel>[0] & { question: string; oddsYes?: number | null };

const ICONS: Record<RegionalScene, ReactElement> = {
  rain: <CloudRain size={15} />, heat: <ThermometerSun size={15} />, air: <Wind size={15} />, waves: <Waves size={15} />,
  river: <Droplet size={15} />, quake: <Activity size={15} />, fire: <Flame size={15} />, wiki: <Globe size={15} />,
};

const pct = (value: number, max: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
const num = (value: number, digits = 0) => value.toLocaleString(undefined, { maximumFractionDigits: digits });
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

function Visual({ scene, reading }: { scene: RegionalScene; reading?: RegionalReading }) {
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
    case "fire": {
      const max = Math.max(line * 1.2, (value ?? 0) * 1.1, 1);
      return (<>
        <div className="rc-count"><span className="rc-big" style={{ color: "#FF8A3D" }}>{value === null ? "–" : num(value)}</span><span className="rc-sub">hotspots so far</span></div>
        <Track fill={value} max={max} line={line} color="#FF8A3D" />
        <div className="rc-sub">Line {num(line)}</div>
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
    <div className="rc-type">{ICONS[scene]}<span className="rc-type-name">{regionalSceneLabel(market, scene)}</span>{status && <span className={`market-status market-status-${status.toLowerCase()}`}>{status}</span>}</div>
    <div className="rc-q">{market.question}</div>
    <Visual scene={scene} reading={reading} />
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
