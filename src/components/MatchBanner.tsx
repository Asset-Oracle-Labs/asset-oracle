import { useState } from "react";
import "./MatchBanner.css";

export type MatchIdentity = {
  home: { name: string; crest: string | null };
  away: { name: string; crest: string | null };
  competition?: string;
  /** Kickoff in milliseconds, when it can be worked out from the market. */
  kickoffMs?: number;
};

// Crests are only shown from the two hosts the backend accepts; anything else becomes a lettered badge.
const TRUSTED_CREST = /^https:\/\/(crests\.football-data\.org|upload\.wikimedia\.org)\//;

// A football market closes 10 minutes before kickoff.
const KICKOFF_AFTER_CLOSE_MS = 10 * 60_000;

function trustedCrest(value: unknown): string | null {
  return typeof value === "string" && TRUSTED_CREST.test(value) ? value : null;
}

type MarketWithQuery = {
  closesAt?: unknown;
  resolutionRule?: { query?: unknown };
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
};

function kickoffFromClose(closesAt: unknown): number | undefined {
  let ms: number | undefined;
  if (typeof closesAt === "number" && Number.isFinite(closesAt)) {
    ms = closesAt < 1e12 ? closesAt * 1000 : closesAt;
  } else if (typeof closesAt === "string" && closesAt.trim()) {
    const text = closesAt.trim();
    ms = /^\d+$/.test(text) ? (Number(text) < 1e12 ? Number(text) * 1000 : Number(text)) : Date.parse(text);
  }
  return ms !== undefined && Number.isFinite(ms) ? ms + KICKOFF_AFTER_CLOSE_MS : undefined;
}

/**
 * Football match markets carry both teams (and their crests) in the market's own data query, so the
 * card can show them before the match is played. Older markets fall back to the accepted-evidence identity.
 */
export function getMatchIdentity(market: MarketWithQuery): MatchIdentity | null {
  const query = market.resolutionRule?.query as Record<string, unknown> | undefined;
  const home = typeof query?.homeTeam === "string" ? query.homeTeam.trim() : "";
  const away = typeof query?.awayTeam === "string" ? query.awayTeam.trim() : "";
  if (home && away) {
    return {
      home: { name: home, crest: trustedCrest(query?.homeCrest) },
      away: { name: away, crest: trustedCrest(query?.awayCrest) },
      competition: typeof query?.competition === "string" ? query.competition.trim() || undefined : undefined,
      kickoffMs: kickoffFromClose(market.closesAt),
    };
  }
  const legacy = market.teamIdentity;
  if (legacy) {
    return {
      home: { name: legacy.home.name, crest: trustedCrest(legacy.home.logoUrl) },
      away: { name: legacy.away.name, crest: trustedCrest(legacy.away.logoUrl) },
    };
  }
  return null;
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 3).toUpperCase();
}

function hashColor(name: string): string {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 360;
  return `hsl(${hash} 55% 45%)`;
}

/** Glow colours for the clubs people most want to predict. Order matters: the first match wins. */
const TEAM_COLORS: Array<[string, string]> = [
  ["manchester city", "#6CABDD"], ["man city", "#6CABDD"],
  ["manchester united", "#DA291C"], ["man united", "#DA291C"],
  ["arsenal", "#EF0107"], ["chelsea", "#2A63D4"], ["liverpool", "#C8102E"],
  ["tottenham", "#5B7BD8"], ["newcastle", "#9AA3AB"], ["aston villa", "#8E2A5C"],
  ["real madrid", "#E6C15A"], ["barcelona", "#A50044"], ["barça", "#A50044"], ["barca", "#A50044"],
  ["atlético", "#CB3524"], ["atletico", "#CB3524"], ["athletic", "#EE2523"],
  ["villarreal", "#FBE122"], ["valencia", "#FF8C00"], ["sevilla", "#D8232A"], ["betis", "#0BB363"],
  ["bayern", "#DC052D"], ["dortmund", "#FDE100"], ["leverkusen", "#E32221"],
  ["juventus", "#AEB4BC"], ["inter", "#0068A8"], ["milan", "#FB090B"], ["napoli", "#12A0D7"],
  ["roma", "#C0392B"], ["lazio", "#87D8F7"], ["atalanta", "#1E71B8"],
  ["paris", "#1F5FA8"], ["psg", "#1F5FA8"], ["marseille", "#2FAEE0"],
];

export function teamColor(name: string): string {
  const lower = name.toLowerCase();
  for (const [needle, color] of TEAM_COLORS) {
    if (lower.includes(needle)) return color;
  }
  return hashColor(name);
}

function formatKickoff(ms: number): string {
  const date = new Date(ms);
  const day = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" });
  return `${day.replace(",", "")} · ${time}`;
}

function TeamCrest({ name, crest, color }: { name: string; crest: string | null; color: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="match-banner-crest" style={{ ["--team-color" as string]: color }}>
      {crest && !failed ? (
        <img src={crest} alt={`${name} crest`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="match-banner-initials" role="img" aria-label={name}>{initials(name)}</span>
      )}
    </span>
  );
}

/** The match panel for football match markets: both crests, team names, competition and kickoff. */
export default function MatchBanner({ identity }: { identity: MatchIdentity }) {
  const homeColor = teamColor(identity.home.name);
  const awayColor = teamColor(identity.away.name);
  return (
    <div
      className="match-banner"
      role="group"
      aria-label={`${identity.home.name} versus ${identity.away.name}`}
      style={{ ["--home-color" as string]: homeColor, ["--away-color" as string]: awayColor }}
    >
      <span className="match-banner-slash" aria-hidden="true" />
      <div className="match-banner-head">
        <span className="match-banner-tag">MATCH</span>
        {identity.competition && <span className="match-banner-competition">{identity.competition}</span>}
      </div>
      <div className="match-banner-teams">
        <div className="match-banner-team">
          <TeamCrest name={identity.home.name} crest={identity.home.crest} color={homeColor} />
          <span className="match-banner-name">{identity.home.name}</span>
          <span className="match-banner-side">Home</span>
        </div>
        <span className="match-banner-vs" aria-hidden="true">VS</span>
        <div className="match-banner-team">
          <TeamCrest name={identity.away.name} crest={identity.away.crest} color={awayColor} />
          <span className="match-banner-name">{identity.away.name}</span>
          <span className="match-banner-side">Away</span>
        </div>
      </div>
      {identity.kickoffMs !== undefined && (
        <span className="match-banner-kickoff">{formatKickoff(identity.kickoffMs)}</span>
      )}
    </div>
  );
}
