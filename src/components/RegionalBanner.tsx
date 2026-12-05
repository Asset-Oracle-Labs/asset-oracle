import type { ReactElement } from "react";
import { regionalSceneLabel, type RegionalScene } from "../utils/regionalScene";

/**
 * Regional market card banners (owner-approved samples, 5 Dec 2026): a small drawing of what the market is about, in
 * Asset Oracle's navy, teal and cyan. Drawn in code, so it loads instantly and stays sharp on every screen.
 */
const NAVY = "#0B2A35";
const DEEP = "#123E49";
const TEAL = "#1D6675";
const MID = "#2A8496";
const CYAN = "#12D9F5";
const LIGHT = "#7AEBFA";
const MUTED = "#8DA9B3";

const SCENES: Record<RegionalScene, ReactElement> = {
  rain: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <circle cx="70" cy="34" r="16" fill={TEAL} /><circle cx="92" cy="28" r="20" fill={MID} /><circle cx="114" cy="36" r="14" fill={TEAL} />
      <rect x="58" y="34" width="66" height="16" rx="8" fill={MID} />
      <g stroke={CYAN} strokeWidth="2" strokeLinecap="round">
        <line x1="66" y1="58" x2="62" y2="70" /><line x1="80" y1="56" x2="76" y2="72" /><line x1="94" y1="58" x2="90" y2="70" />
        <line x1="108" y1="56" x2="104" y2="72" /><line x1="120" y1="58" x2="116" y2="68" />
      </g>
    </>
  ),
  heat: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <circle cx="90" cy="40" r="18" fill={CYAN} /><circle cx="90" cy="40" r="11" fill={LIGHT} />
      <g stroke={CYAN} strokeWidth="3" strokeLinecap="round">
        <line x1="90" y1="10" x2="90" y2="16" /><line x1="90" y1="64" x2="90" y2="70" /><line x1="60" y1="40" x2="66" y2="40" /><line x1="114" y1="40" x2="120" y2="40" />
        <line x1="69" y1="19" x2="73" y2="23" /><line x1="107" y1="57" x2="111" y2="61" /><line x1="111" y1="19" x2="107" y2="23" /><line x1="73" y1="57" x2="69" y2="61" />
      </g>
      <rect x="0" y="74" width="180" height="12" fill={DEEP} />
    </>
  ),
  air: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <rect x="30" y="40" width="16" height="46" fill={DEEP} /><rect x="50" y="28" width="20" height="58" fill={TEAL} /><rect x="74" y="46" width="14" height="40" fill={DEEP} />
      <rect x="92" y="22" width="22" height="64" fill={TEAL} /><rect x="118" y="36" width="18" height="50" fill={DEEP} /><rect x="140" y="48" width="14" height="38" fill={TEAL} />
      <g fill={MUTED} opacity=".45"><ellipse cx="50" cy="30" rx="44" ry="8" /><ellipse cx="120" cy="22" rx="52" ry="9" /><ellipse cx="90" cy="50" rx="70" ry="7" /></g>
    </>
  ),
  waves: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <path d="M0 44 Q22 30 45 44 T90 44 T135 44 T180 44 V86 H0Z" fill={DEEP} />
      <path d="M0 58 Q22 44 45 58 T90 58 T135 58 T180 58 V86 H0Z" fill={TEAL} />
      <path d="M0 70 Q22 60 45 70 T90 70 T135 70 T180 70 V86 H0Z" fill={CYAN} />
    </>
  ),
  river: (
    <>
      <rect width="180" height="86" fill={DEEP} />
      <path d="M-5 70 C40 40 70 80 100 50 S150 30 185 40 L185 56 C150 48 130 66 100 66 S40 60 -5 86Z" fill={CYAN} />
      <circle cx="30" cy="22" r="8" fill={TEAL} /><circle cx="150" cy="70" r="9" fill={TEAL} /><circle cx="140" cy="18" r="6" fill={TEAL} />
    </>
  ),
  quake: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <g stroke={DEEP} strokeWidth="1"><line x1="0" y1="22" x2="180" y2="22" /><line x1="0" y1="43" x2="180" y2="43" /><line x1="0" y1="64" x2="180" y2="64" /></g>
      <polyline points="0,43 40,43 48,38 54,48 60,43 74,43 80,18 86,70 92,10 98,74 104,30 110,52 116,43 180,43" fill="none" stroke={CYAN} strokeWidth="2.5" strokeLinejoin="round" />
    </>
  ),
  fire: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <path d="M60 86 C55 66 70 58 68 40 C80 52 84 60 82 70 C88 62 90 50 98 40 C102 56 112 64 110 86Z" fill={TEAL} />
      <path d="M74 86 C72 74 80 68 82 58 C88 66 92 74 90 86Z" fill={CYAN} />
      <path d="M120 86 C118 74 128 68 126 56 C134 66 138 74 136 86Z" fill={MID} />
      <path d="M34 86 C33 78 40 72 40 64 C46 72 48 78 46 86Z" fill={MID} />
    </>
  ),
  wiki: (
    <>
      <rect width="180" height="86" fill={NAVY} />
      <g fill={TEAL}><rect x="34" y="50" width="16" height="26" rx="2" /><rect x="58" y="38" width="16" height="38" rx="2" /><rect x="82" y="26" width="16" height="50" rx="2" /><rect x="106" y="44" width="16" height="32" rx="2" /></g>
      <rect x="130" y="16" width="16" height="60" rx="2" fill={CYAN} />
      <text x="138" y="12" textAnchor="middle" fontSize="9" fill={LIGHT} fontFamily="sans-serif">W</text>
    </>
  ),
};

type BannerMarket = { resolutionRule?: { sourceId?: string | null; query?: Record<string, unknown> | null } | null };

export default function RegionalBanner({ scene, market }: { scene: RegionalScene; market: BannerMarket }) {
  const label = regionalSceneLabel(market, scene);
  return (
    <div className="regional-banner">
      <svg viewBox="0 0 180 86" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>{SCENES[scene]}</svg>
      <span className="regional-banner-label">{label}</span>
    </div>
  );
}
