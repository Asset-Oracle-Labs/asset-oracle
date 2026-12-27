import { useId } from "react";

export type MedalTier = "gold" | "silver" | "bronze";

const METAL: Record<MedalTier, { light: string; mid: string; deep: string; ink: string }> = {
  gold: { light: "#FFF3C4", mid: "#E3B23C", deep: "#9A6B0C", ink: "#4A3200" },
  silver: { light: "#FFFFFF", mid: "#C3CDD2", deep: "#6E7C83", ink: "#26323A" },
  bronze: { light: "#FBD3AE", mid: "#C27D45", deep: "#7A4319", ink: "#3A1C06" },
};

/**
 * A struck metal medal on a short navy ribbon for places 1, 2 and 3, with the place pressed into its face
 * (Real metal look, owner, 27 Dec 2026).
 */
export default function MedalIcon({ tier, place, size = 32 }: { tier: MedalTier; place: number; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const metal = METAL[tier];
  return (
    <svg className={`medal-icon is-${tier}`} width={size} height={size * 1.25} viewBox="0 0 40 50" role="img" aria-label={`Place ${place}, ${tier} medal`}>
      <defs>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="0.5" stopColor={metal.deep} />
          <stop offset="1" stopColor={metal.mid} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="0.45" stopColor={metal.mid} />
          <stop offset="0.8" stopColor={metal.deep} />
          <stop offset="1" stopColor={metal.mid} />
        </linearGradient>
      </defs>
      {/* Ribbon: two navy tails, each with a stripe in the medal's metal. */}
      <path d="M10 0h8l6 18-7 4Z" fill="#1E3A5F" />
      <path d="M30 0h-8l-6 18 7 4Z" fill="#2B4F7A" />
      <path d="M13 0h2.2l5.6 16.8-1.6 0.9Z" fill={metal.mid} />
      <path d="M27 0h-2.2l-5.6 16.8 1.6 0.9Z" fill={metal.mid} />
      <circle cx="20" cy="34" r="15" fill={`url(#${id}-edge)`} />
      <circle cx="20" cy="34" r="12.4" fill={`url(#${id}-face)`} />
      <circle cx="20" cy="34" r="12.4" fill="none" stroke={metal.deep} strokeOpacity="0.45" strokeWidth="0.8" />
      <text x="20" y="39.2" textAnchor="middle" fontSize="13" fontWeight="800" fontFamily="Inter, system-ui, sans-serif" fill="#FFFFFF" fillOpacity="0.55">{place}</text>
      <text x="20" y="38.5" textAnchor="middle" fontSize="13" fontWeight="800" fontFamily="Inter, system-ui, sans-serif" fill={metal.ink}>{place}</text>
    </svg>
  );
}
