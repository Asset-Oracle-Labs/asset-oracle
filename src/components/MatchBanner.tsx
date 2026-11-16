import { useState } from "react";
import "./MatchBanner.css";

export type MatchIdentity = {
  home: { name: string; crest: string | null };
  away: { name: string; crest: string | null };
  competition?: string;
};

// Crests are only shown from the two hosts the backend accepts; anything else becomes a lettered badge.
const TRUSTED_CREST = /^https:\/\/(crests\.football-data\.org|upload\.wikimedia\.org)\//;

function trustedCrest(value: unknown): string | null {
  return typeof value === "string" && TRUSTED_CREST.test(value) ? value : null;
}

type MarketWithQuery = {
  resolutionRule?: { query?: unknown };
  teamIdentity?: { home: { name: string; logoUrl: string | null }; away: { name: string; logoUrl: string | null } } | null;
};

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

function badgeColor(name: string): string {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 360;
  return `hsl(${hash} 52% 38%)`;
}

function TeamCrest({ name, crest }: { name: string; crest: string | null }) {
  const [failed, setFailed] = useState(false);
  if (crest && !failed) {
    return (
      <span className="match-banner-crest">
        <img src={crest} alt={`${name} crest`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span className="match-banner-badge" style={{ background: badgeColor(name) }} role="img" aria-label={name}>
      {initials(name)}
    </span>
  );
}

/** The home team, "VS", and the away team, each with its crest, for football match markets. */
export default function MatchBanner({ identity }: { identity: MatchIdentity }) {
  return (
    <div className="match-banner" role="group" aria-label={`${identity.home.name} versus ${identity.away.name}`}>
      <div className="match-banner-team">
        <TeamCrest name={identity.home.name} crest={identity.home.crest} />
        <span className="match-banner-name">{identity.home.name}</span>
        <span className="match-banner-side">Home</span>
      </div>
      <span className="match-banner-vs" aria-hidden="true">VS</span>
      <div className="match-banner-team">
        <TeamCrest name={identity.away.name} crest={identity.away.crest} />
        <span className="match-banner-name">{identity.away.name}</span>
        <span className="match-banner-side">Away</span>
      </div>
      {identity.competition && <span className="match-banner-meta">{identity.competition}</span>}
    </div>
  );
}
