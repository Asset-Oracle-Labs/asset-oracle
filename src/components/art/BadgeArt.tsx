import { CalendarCheck, ChevronsUp, Crosshair, Crown, FlaskConical, Flame, Gem, GraduationCap, Medal, Megaphone, Swords, Target, type LucideIcon } from "lucide-react";
import { useId } from "react";

/** Each badge's icon and its three colours (light, middle, deep), for the Shields artwork (owner's pick, 22 Dec 2026). */
const ART: Record<string, { icon: LucideIcon; colours: [string, string, string] }> = {
  "early-tester": { icon: FlaskConical, colours: ["#8FF6FF", "#0A8FAE", "#064B5C"] },
  ambassador: { icon: Megaphone, colours: ["#C9BCFF", "#5B44D6", "#2A1C78"] },
  "tier-bronze": { icon: Medal, colours: ["#F6C08F", "#A4622E", "#4E2A0E"] },
  "tier-silver": { icon: Medal, colours: ["#FFFFFF", "#9AA8B0", "#4A565C"] },
  "tier-gold": { icon: Medal, colours: ["#FFE89A", "#D49A12", "#6A4600"] },
  "tier-diamond": { icon: Gem, colours: ["#F0FDFF", "#6FD3FF", "#2A6FB8"] },
  first: { icon: Target, colours: ["#9BF5C4", "#13A463", "#06502E"] },
  regular: { icon: CalendarCheck, colours: ["#8FF0E2", "#0E9F8A", "#064A40"] },
  veteran: { icon: ChevronsUp, colours: ["#A9C8FF", "#2F5FD0", "#14296A"] },
  hot: { icon: Flame, colours: ["#FFC38F", "#E2561A", "#6E2006"] },
  underdog: { icon: Swords, colours: ["#FFB0DC", "#C03B83", "#5A1238"] },
  sharp: { icon: Crosshair, colours: ["#9FE9FF", "#1C8FD6", "#0A3E66"] },
  ace: { icon: Crown, colours: ["#FFE89A", "#C98A0B", "#5E3E00"] },
  graduate: { icon: GraduationCap, colours: ["#D7F59B", "#6EA319", "#2F4A06"] },
};
const LOCKED: [string, string, string] = ["#C9D1D5", "#6E7C83", "#2E3A40"];

function hexPoints(r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(32 + r * Math.cos(a)).toFixed(1)},${(32 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

/** A badge drawn as a gem-cut hexagon in its own colour, with its icon; greyed out until it is earned. */
export default function BadgeArt({ id, earned }: { id: string; earned: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const art = ART[id] ?? { icon: Medal, colours: LOCKED };
  const [light, mid, deep] = earned ? art.colours : LOCKED;
  const Icon = art.icon;
  return (
    <span className={`badge-art${earned ? "" : " is-locked"}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <defs>
          <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} /><stop offset="1" stopColor={mid} /></linearGradient>
          <linearGradient id={`${uid}-core`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={mid} /><stop offset="1" stopColor={deep} /></linearGradient>
        </defs>
        <polygon points={hexPoints(30)} fill={`url(#${uid}-rim)`} />
        <polygon points={hexPoints(24.5)} fill={`url(#${uid}-core)`} />
        <path d="M11 26 L32 7.5 L53 26 Z" fill="#FFFFFF" opacity="0.16" />
      </svg>
      <Icon className="badge-art-icon" strokeWidth={2.2} />
    </span>
  );
}
