import { CalendarCheck, ChevronsUp, Crosshair, Crown, FlaskConical, Flame, Gem, GraduationCap, Medal, Megaphone, Swords, Target, type LucideIcon } from "lucide-react";
import { useId } from "react";

/** Each badge's icon, its enamel colours (light, middle, deep) and the metal of its rim, for the Real metal pins (owner's pick, 27 Dec 2026). */
type Rim = "brass" | "bronze" | "silver" | "gold";
const RIM: Record<Rim, [string, string, string, string]> = {
  brass: ["#FFF4CF", "#D4A93F", "#8F6A17", "#F0D58A"],
  bronze: ["#FFD9B5", "#B8763E", "#6E3B16", "#E0A878"],
  silver: ["#FFFFFF", "#B9C3C8", "#6F7C83", "#E4E9EB"],
  gold: ["#FFF4CF", "#E3B23C", "#9A6B0C", "#F6DC8E"],
};
const ART: Record<string, { icon: LucideIcon; colours: [string, string, string]; rim: Rim }> = {
  "early-tester": { icon: FlaskConical, colours: ["#8FF6FF", "#0A8FAE", "#064B5C"], rim: "brass" },
  ambassador: { icon: Megaphone, colours: ["#C9BCFF", "#5B44D6", "#2A1C78"], rim: "brass" },
  "tier-bronze": { icon: Medal, colours: ["#F6C08F", "#A4622E", "#4E2A0E"], rim: "bronze" },
  "tier-silver": { icon: Medal, colours: ["#FFFFFF", "#8E9CA4", "#4A565C"], rim: "silver" },
  "tier-gold": { icon: Medal, colours: ["#FFE89A", "#D49A12", "#6A4600"], rim: "gold" },
  "tier-diamond": { icon: Gem, colours: ["#F0FDFF", "#3FA9E6", "#2A6FB8"], rim: "silver" },
  first: { icon: Target, colours: ["#9BF5C4", "#13A463", "#06502E"], rim: "brass" },
  regular: { icon: CalendarCheck, colours: ["#8FF0E2", "#0E9F8A", "#064A40"], rim: "brass" },
  veteran: { icon: ChevronsUp, colours: ["#A9C8FF", "#2F5FD0", "#14296A"], rim: "brass" },
  hot: { icon: Flame, colours: ["#FFC38F", "#E2561A", "#6E2006"], rim: "brass" },
  underdog: { icon: Swords, colours: ["#FFB0DC", "#C03B83", "#5A1238"], rim: "brass" },
  sharp: { icon: Crosshair, colours: ["#9FE9FF", "#1C8FD6", "#0A3E66"], rim: "brass" },
  ace: { icon: Crown, colours: ["#FFE89A", "#C98A0B", "#5E3E00"], rim: "brass" },
  graduate: { icon: GraduationCap, colours: ["#D7F59B", "#6EA319", "#2F4A06"], rim: "brass" },
};

/**
 * A badge drawn as a round enamel pin: a metal rim around a coloured enamel face with the badge's icon. A badge not
 * earned yet is an empty dashed slot in the page's own colours, so it reads as a place waiting to be filled.
 */
export default function BadgeArt({ id, earned }: { id: string; earned: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const art = ART[id] ?? { icon: Medal, colours: ["#C9D1D5", "#6E7C83", "#2E3A40"], rim: "silver" as Rim };
  const Icon = art.icon;
  if (!earned) {
    return (
      <span className="badge-art is-locked" aria-hidden="true" style={{ opacity: 1, filter: "none" }}>
        <svg viewBox="0 0 64 64" width="100%" height="100%">
          <circle cx="32" cy="32" r="30" strokeWidth="2" strokeDasharray="5 4" style={{ fill: "var(--surface, #F1EEE6)", stroke: "var(--border, #DDD7CB)" }} />
        </svg>
        <Icon className="badge-art-icon" strokeWidth={2} style={{ color: "var(--muted, #5B6B73)", width: "38%", height: "38%", transform: "translate(-50%, -50%)" }} />
      </span>
    );
  }
  const [light, mid, deep] = art.colours;
  const rim = RIM[art.rim];
  return (
    <span className="badge-art" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <defs>
          <linearGradient id={`${uid}-rim`} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor={rim[0]} /><stop offset="0.32" stopColor={rim[1]} /><stop offset="0.68" stopColor={rim[2]} /><stop offset="1" stopColor={rim[3]} />
          </linearGradient>
          <radialGradient id={`${uid}-face`} cx="0.35" cy="0.28" r="0.8">
            <stop offset="0" stopColor={light} /><stop offset="0.42" stopColor={mid} /><stop offset="1" stopColor={deep} />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="31" fill={`url(#${uid}-rim)`} />
        <circle cx="32" cy="32" r="25.5" fill={deep} opacity="0.55" />
        <circle cx="32" cy="32.6" r="25" fill={`url(#${uid}-face)`} />
      </svg>
      <Icon className="badge-art-icon" strokeWidth={2.2} style={{ width: "40%", height: "40%", transform: "translate(-50%, -50%)" }} />
    </span>
  );
}
