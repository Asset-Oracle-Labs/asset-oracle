import { useState } from "react";
import "./MatchBanner.css";
import { isUploadedImage } from "../utils/proposalImage";
import { formatDateParts } from "../utils/intlCache";
import { nameInitials } from "../utils/initials";

export type MatchIdentity = {
  home: { name: string; crest: string | null };
  away: { name: string; crest: string | null };
  competition?: string;
  /** Football by default; "basketball" for NBA games; "american-football" for NFL games; "tennis" for tennis. */
  sport?: "football" | "basketball" | "tennis" | "american-football" | "hockey" | "cricket" | "mma" | "rugby" | "formula-1";
  /** Kickoff (tip-off) in milliseconds, when it can be worked out from the market. */
  kickoffMs?: number;
  /** A match the community proposed (owner, 13 Dec 2026): marked as such, in the same space as a kickoff line. */
  community?: { closesMs?: number };
};

// Crests and logos are only shown from the hosts the backend accepts; anything else becomes a lettered badge.
const TRUSTED_CREST = /^https:\/\/(crests\.football-data\.org|upload\.wikimedia\.org|media\.api-sports\.io)\//;

// A football market closes 10 minutes before kickoff; NBA and NFL markets close 5 minutes before the start.
const KICKOFF_AFTER_CLOSE_MS = 10 * 60_000;
const TIPOFF_AFTER_CLOSE_MS = 5 * 60_000;
// A tennis market closes 60 minutes before the scheduled start.
const TENNIS_START_AFTER_CLOSE_MS = 60 * 60_000;

function trustedCrest(value: unknown, missingLogos?: readonly string[] | null): string | null {
  // A small picture uploaded with a person's own proposal is also accepted. A link the server found to be a
  // provider's "image not available" picture, or gone, is left out so the team's initials show (owner, 19 Dec 2026).
  if (typeof value === "string" && missingLogos?.includes(value)) return null;
  return typeof value === "string" && (TRUSTED_CREST.test(value) || isUploadedImage(value)) ? value : null;
}

type MarketWithQuery = {
  closesAt?: unknown;
  sport?: unknown;
  resolutionRule?: { sourceId?: unknown; query?: unknown };
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
  missingLogos?: readonly string[] | null;
};

function kickoffFromClose(closesAt: unknown, afterCloseMs = KICKOFF_AFTER_CLOSE_MS): number | undefined {
  let ms: number | undefined;
  if (typeof closesAt === "number" && Number.isFinite(closesAt)) {
    ms = closesAt < 1e12 ? closesAt * 1000 : closesAt;
  } else if (typeof closesAt === "string" && closesAt.trim()) {
    const text = closesAt.trim();
    ms = /^\d+$/.test(text) ? (Number(text) < 1e12 ? Number(text) * 1000 : Number(text)) : Date.parse(text);
  }
  return ms !== undefined && Number.isFinite(ms) ? ms + afterCloseMs : undefined;
}

/**
 * Football and NBA game markets carry both teams (and their crests) in the market's own data query, so the
 * card can show them before the match is played. Older markets fall back to the accepted-evidence identity.
 */
export function getMatchIdentity(market: MarketWithQuery): MatchIdentity | null {
  const query = market.resolutionRule?.query as Record<string, unknown> | undefined;
  const home = typeof query?.homeTeam === "string" ? query.homeTeam.trim() : "";
  const away = typeof query?.awayTeam === "string" ? query.awayTeam.trim() : "";
  if (home && away) {
    const sourceId = typeof market.resolutionRule?.sourceId === "string" ? market.resolutionRule.sourceId.trim().toLowerCase() : "";
    const basketball = market.sport === "basketball" || sourceId === "api-nba";
    const nfl = market.sport === "american-football" || sourceId === "api-american-football";
    const tennis = market.sport === "tennis" || sourceId === "livetennisapi";
    // Sports added 16 Dec 2026: cricket and F1 markets close 10 minutes before the start, UFC and rugby 5.
    const extra = ({ cricketdata: "cricket", "api-mma": "mma", "api-rugby": "rugby", "jolpica-f1": "formula-1" } as const)[sourceId as "cricketdata"]
      ?? (["cricket", "mma", "rugby", "formula-1"].includes(String(market.sport)) ? market.sport as "cricket" | "mma" | "rugby" | "formula-1" : undefined);
    if (extra) {
      return {
        home: { name: home, crest: trustedCrest(query?.homeCrest, market.missingLogos) },
        away: { name: away, crest: trustedCrest(query?.awayCrest, market.missingLogos) },
        competition: typeof query?.competition === "string" ? query.competition.trim() || undefined : undefined,
        sport: extra,
        kickoffMs: kickoffFromClose(market.closesAt, extra === "cricket" || extra === "formula-1" ? KICKOFF_AFTER_CLOSE_MS : TIPOFF_AFTER_CLOSE_MS),
      };
    }
    return {
      home: { name: home, crest: trustedCrest(query?.homeCrest, market.missingLogos) },
      away: { name: away, crest: trustedCrest(query?.awayCrest, market.missingLogos) },
      competition: typeof query?.competition === "string" ? query.competition.trim() || undefined : undefined,
      sport: tennis ? "tennis" : nfl ? "american-football" : basketball ? "basketball" : "football",
      // A person's own proposal closes whenever they chose, so its closing time says nothing about kickoff.
      kickoffMs: sourceId === "human-validation" ? undefined : kickoffFromClose(market.closesAt, tennis ? TENNIS_START_AFTER_CLOSE_MS : basketball || nfl ? TIPOFF_AFTER_CLOSE_MS : KICKOFF_AFTER_CLOSE_MS),
      ...(sourceId === "human-validation" ? { community: { closesMs: kickoffFromClose(market.closesAt, 0) } } : {}),
    };
  }
  const legacy = market.teamIdentity;
  if (legacy) {
    return {
      home: { name: legacy.home.name, crest: trustedCrest(legacy.home.logoUrl, market.missingLogos) },
      away: { name: legacy.away.name, crest: trustedCrest(legacy.away.logoUrl, market.missingLogos) },
    };
  }
  return null;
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

/** Glow colours for NBA teams. Order matters: "hornets" must come before "nets". */
const NBA_TEAM_COLORS: Array<[string, string]> = [
  ["lakers", "#FDB927"], ["clippers", "#E23B4F"], ["warriors", "#FFC72C"], ["kings", "#7B5EB8"], ["suns", "#F26B21"],
  ["celtics", "#1BA660"], ["knicks", "#F58426"], ["hornets", "#1D8FB0"], ["nets", "#A0A7AD"], ["76ers", "#1D6FCA"], ["sixers", "#1D6FCA"],
  ["raptors", "#CE1141"], ["bulls", "#CE1141"], ["cavaliers", "#B3375B"], ["pistons", "#4A78E0"], ["pacers", "#FDBB30"],
  ["bucks", "#3FA66B"], ["hawks", "#E03A3E"], ["heat", "#E23B4F"], ["magic", "#1E8FD0"], ["wizards", "#4A6FC8"],
  ["nuggets", "#FEC524"], ["timberwolves", "#3E8BD9"], ["thunder", "#1E9BE0"], ["trail blazers", "#E03A3E"], ["blazers", "#E03A3E"],
  ["jazz", "#7A5BD5"], ["mavericks", "#2C7FD6"], ["rockets", "#CE1141"], ["grizzlies", "#5D76A9"], ["pelicans", "#4A7DBE"], ["spurs", "#A7ADB3"],
];

export function teamColor(name: string, sport: "football" | "basketball" = "football"): string {
  const lower = name.toLowerCase();
  for (const [needle, color] of sport === "basketball" ? NBA_TEAM_COLORS : TEAM_COLORS) {
    if (lower.includes(needle)) return color;
  }
  return hashColor(name);
}

function formatKickoff(ms: number): string {
  const date = new Date(ms);
  const day = formatDateParts(date, "en-GB", { weekday: "short", day: "numeric", month: "short" });
  const time = formatDateParts(date, "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" });
  return `${day.replace(",", "")} · ${time}`;
}

function TeamCrest({ name, crest, color }: { name: string; crest: string | null; color: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="match-banner-crest" style={{ ["--team-color" as string]: color }}>
      {crest && !failed ? (
        <img src={crest} alt={`${name} crest`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="match-banner-initials" role="img" aria-label={name}>{nameInitials(name)}</span>
      )}
    </span>
  );
}

/** The match panel for football, NBA and NFL game markets: both logos, team names, competition and start time. */
export default function MatchBanner({ identity }: { identity: MatchIdentity }) {
  const basketball = identity.sport === "basketball";
  const colorSport = basketball ? "basketball" : "football";
  const homeColor = teamColor(identity.home.name, colorSport);
  const awayColor = teamColor(identity.away.name, colorSport);
  const extraTags: Record<string, string> = { hockey: "HOCKEY", cricket: "CRICKET", mma: "UFC", rugby: "RUGBY", "formula-1": "FORMULA 1" };
  const sportTag = basketball ? "NBA" : identity.sport === "american-football" ? "NFL" : identity.sport === "tennis" ? "TENNIS"
    : extraTags[identity.sport ?? ""] ?? "MATCH";
  const tag = identity.community ? `COMMUNITY · ${sportTag}` : sportTag;
  const competition = identity.competition && identity.competition.toUpperCase() !== sportTag ? identity.competition : undefined;
  return (
    <div
      className="match-banner"
      role="group"
      aria-label={`${identity.home.name} versus ${identity.away.name}`}
      style={{
        ["--home-color" as string]: homeColor,
        ["--away-color" as string]: awayColor,
        ...(basketball ? { ["--accent" as string]: "#FF8A3D" } : {}),
      }}
    >
      <span className="match-banner-slash" aria-hidden="true" />
      <div className="match-banner-head">
        <span className={`match-banner-tag${identity.community ? " match-banner-tag-community" : ""}`}>{tag}</span>
        {competition && <span className="match-banner-competition">{competition}</span>}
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
      {identity.kickoffMs !== undefined ? (
        <span className="match-banner-kickoff">{formatKickoff(identity.kickoffMs)}</span>
      ) : identity.community ? (
        // Takes the kickoff line's place, so a community card is exactly as tall as the team's match cards.
        <span className="match-banner-kickoff match-banner-community">
          Community proposal{identity.community.closesMs !== undefined ? ` · closes ${formatDateParts(new Date(identity.community.closesMs), "en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "")}` : ""}
        </span>
      ) : null}
    </div>
  );
}
