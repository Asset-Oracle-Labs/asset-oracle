import { useId } from "react";

export type MedalTier = "gold" | "silver" | "bronze";

const METAL: Record<MedalTier, { light: string; mid: string; deep: string; ink: string }> = {
  gold: { light: "#FFF1B0", mid: "#F5C542", deep: "#B8860B", ink: "#5A3E00" },
  silver: { light: "#FFFFFF", mid: "#C9D3D8", deep: "#7F8D94", ink: "#2E3A40" },
  bronze: { light: "#FFD2A8", mid: "#D08A4E", deep: "#8A4F22", ink: "#3E1F08" },
};

/** A drawn medal on a ribbon for places 1, 2 and 3 (owner, 22 Dec 2026), with the place on its face. */
export default function MedalIcon({ tier, place, size = 32 }: { tier: MedalTier; place: number; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const metal = METAL[tier];
  return (
    <svg className={`medal-icon is-${tier}`} width={size} height={size * 1.2} viewBox="0 0 40 48" role="img" aria-label={`Place ${place}, ${tier} medal`}>
      <defs>
        <radialGradient id={`${id}-face`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={metal.light} />
          <stop offset="0.55" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.deep} />
        </radialGradient>
      </defs>
      {/* Ribbon: two tails in the brand's teal and cyan. */}
      <path d="M9 0 H19 L24 16 L16 20 Z" fill="#0E7C8C" />
      <path d="M31 0 H21 L16 16 L24 20 Z" fill="#12D9F5" />
      <circle cx="20" cy="31" r="15" fill={metal.deep} />
      <circle cx="20" cy="31" r="13.2" fill={`url(#${id}-face)`} />
      <circle cx="20" cy="31" r="10.2" fill="none" stroke={metal.light} strokeOpacity="0.7" strokeWidth="1" />
      <text x="20" y="35.5" textAnchor="middle" fontSize="13" fontWeight="800" fontFamily="Inter, system-ui, sans-serif" fill={metal.ink}>{place}</text>
    </svg>
  );
}
