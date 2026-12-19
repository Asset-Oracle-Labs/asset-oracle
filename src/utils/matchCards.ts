/**
 * Milestone 3 match card: every market on one match (football, NBA, NFL, later tennis) is shown as one card. Pure
 * helpers, easy to test: grouping, the rows inside the card, the crowd favourite and the kickoff countdown.
 */

export type MatchMarket = {
  id: string;
  question: string;
  closesAt: string;
  sport?: string | null;
  oddsYes?: number | null;
  onchainMarketId?: string | null;
  onchainManagerAddress?: string | null;
  totalStaked?: string | null;
  resolutionRule?: {
    sourceId: string;
    metric: string;
    targetValue: number;
    query?: Record<string, unknown> | null;
  } | null;
  /** Logo links the server found to be a provider's "image not available" picture, or gone: initials are shown. */
  missingLogos?: readonly string[] | null;
};

export type MatchGroup<T extends MatchMarket> = {
  key: string;
  sport: string;
  home: string;
  away: string;
  homeCrest: string | null;
  awayCrest: string | null;
  competition: string;
  closesAt: string;
  markets: T[];
};

/** One option on a row: which market it backs and on which side. */
export type PickOption<T extends MatchMarket> = { label: string; market: T; yesSide: boolean; percent: number | null };
export type MatchRow<T extends MatchMarket> = { key: string; title: string; options: [PickOption<T>, PickOption<T>] };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Pure: a team's logo link, or null when there is none or the server found it missing (owner, 19 Dec 2026). */
export function usableCrest(value: unknown, missingLogos?: readonly string[] | null): string | null {
  const url = text(value);
  return url && !missingLogos?.includes(url) ? url : null;
}

/** The match a market belongs to, or null for a market that is not about one match. */
export function matchKeyOf(market: MatchMarket): string | null {
  const query = market.resolutionRule?.query ?? {};
  const id = query.matchId;
  if (typeof id !== "number" && typeof id !== "string") return null;
  return `${(market.resolutionRule?.sourceId ?? "").toLowerCase()}:${id}`;
}

/** Pure: sports markets grouped by match (two or more markets on one match make a card); the rest are left as they are. */
export function groupByMatch<T extends MatchMarket>(markets: readonly T[]): { groups: MatchGroup<T>[]; singles: T[] } {
  const byKey = new Map<string, T[]>();
  const singles: T[] = [];
  for (const market of markets) {
    const key = matchKeyOf(market);
    if (!key) { singles.push(market); continue; }
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key)!.push(market);
  }
  const groups: MatchGroup<T>[] = [];
  for (const [key, list] of byKey) {
    if (list.length < 2) { singles.push(...list); continue; }
    const query = list[0].resolutionRule?.query ?? {};
    const close = list.map((market) => Date.parse(market.closesAt)).filter(Number.isFinite);
    groups.push({
      key,
      sport: text(list[0].sport) || "football",
      home: text(query.homeTeam) || "Home",
      away: text(query.awayTeam) || "Away",
      homeCrest: usableCrest(query.homeCrest, list.flatMap((market) => market.missingLogos ?? [])),
      awayCrest: usableCrest(query.awayCrest, list.flatMap((market) => market.missingLogos ?? [])),
      competition: text(query.competition),
      closesAt: close.length ? new Date(Math.min(...close)).toISOString() : list[0].closesAt,
      markets: list,
    });
  }
  return { groups, singles };
}

const pct = (market: MatchMarket, yes: boolean): number | null =>
  typeof market.oddsYes === "number" ? Math.round(yes ? market.oddsYes : 100 - market.oddsYes) : null;

const line = (market: MatchMarket) => {
  const value = market.resolutionRule?.targetValue;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
};

/** Pure: the rows inside a match card, in a fixed order. Markets without a known row get a plain Yes/No row. */
export function matchRows<T extends MatchMarket>(group: MatchGroup<T>): MatchRow<T>[] {
  const byMetric = new Map<string, T>();
  for (const market of group.markets) byMetric.set(market.resolutionRule?.metric ?? "", market);
  const used = new Set<string>();
  const rows: MatchRow<T>[] = [];
  const pair = (key: string, title: string, a: string, b: string, labels: [string, string]) => {
    const first = byMetric.get(a), second = byMetric.get(b);
    if (!first || !second) return;
    used.add(a); used.add(b);
    rows.push({ key, title, options: [
      { label: labels[0], market: first, yesSide: true, percent: pct(first, true) },
      { label: labels[1], market: second, yesSide: true, percent: pct(second, true) },
    ] });
  };
  const yesNo = (metric: string, title: string, labels: [string, string] = ["Yes", "No"]) => {
    const market = byMetric.get(metric);
    if (!market) return;
    used.add(metric);
    rows.push({ key: metric, title, options: [
      { label: labels[0], market, yesSide: true, percent: pct(market, true) },
      { label: labels[1], market, yesSide: false, percent: pct(market, false) },
    ] });
  };
  pair("winner", "Who will win?", "home_win", "away_win", [group.home, group.away]);
  // One market for the winner (cricket, rugby; 16 Dec 2026): YES is the first team, NO the second; a draw is refunded.
  yesNo("winner_side", "Who will win?", [group.home, group.away]);
  yesNo("winner_margin", "Who will win?", [group.home, group.away]);
  const runs = byMetric.get("home_runs");
  if (runs) yesNo("home_runs", `${group.home} runs: over or under ${line(runs)}?`, ["Over", "Under"]);
  const wickets = byMetric.get("total_wickets");
  if (wickets) yesNo("total_wickets", `Wickets: over or under ${line(wickets)}?`, ["Over", "Under"]);
  const goals = byMetric.get("total_goals");
  if (goals) yesNo("total_goals", `Goals: over or under ${line(goals)}?`, ["Over", "Under"]);
  const points = byMetric.get("total_points");
  if (points) yesNo("total_points", `Total points: over or under ${line(points)}?`, ["Over", "Under"]);
  const homePoints = byMetric.get("home_points");
  if (homePoints) yesNo("home_points", `${group.home} points: over or under ${line(homePoints)}?`, ["Over", "Under"]);
  const half = byMetric.get("first_half_points");
  if (half) yesNo("first_half_points", `First-half points: over or under ${line(half)}?`, ["Over", "Under"]);
  yesNo("both_teams_score", "Both teams to score?");
  pair("half-time", "Who leads at half-time?", "home_lead_ht", "away_lead_ht", [group.home, group.away]);
  // One market for the half-time leader (owner, 16 Dec 2026): YES is the home team, NO the away team; level is refunded.
  if (!used.has("ht_margin")) yesNo("ht_margin", "Who will lead at half-time?", [group.home, group.away]);
  if (byMetric.has("home_lead_ht") && !used.has("home_lead_ht")) yesNo("home_lead_ht", `Will ${group.home} lead at half-time?`);
  yesNo("clean_sheet", "Will there be a clean sheet?");
  yesNo("overtime", "Will it go to overtime?");
  if (byMetric.has("home_win") && !used.has("home_win")) yesNo("home_win", `Will ${group.home} win?`);
  for (const market of group.markets) {
    const metric = market.resolutionRule?.metric ?? "";
    if (used.has(metric)) continue;
    used.add(metric);
    rows.push({ key: `other-${market.id}`, title: market.question, options: [
      { label: "Yes", market, yesSide: true, percent: pct(market, true) },
      { label: "No", market, yesSide: false, percent: pct(market, false) },
    ] });
  }
  return rows;
}

/** Pure: the crowd favourite to win (the winner option with the larger share), or null before anyone picks. */
export function crowdFavourite<T extends MatchMarket>(group: MatchGroup<T>): { label: string; percent: number } | null {
  const winner = matchRows(group).find((row) => row.key === "winner");
  if (!winner) return null;
  const [a, b] = winner.options;
  if (a.percent === null && b.percent === null) return null;
  const best = (a.percent ?? 0) >= (b.percent ?? 0) ? a : b;
  return best.percent ? { label: `${best.label} to win`, percent: best.percent } : null;
}

/** Pure: "2 days 4 hours", "3 hours 12 minutes", "4 min 09 s" (seconds only in the last hour), or null once started. */
export function countdownText(targetMs: number, nowMs: number): string | null {
  const left = targetMs - nowMs;
  if (!Number.isFinite(left) || left <= 0) return null;
  const minutes = Math.floor(left / 60_000);
  const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), mins = minutes % 60;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (days > 0) return `${plural(days, "day")} ${plural(hours, "hour")}`;
  if (hours > 0) return `${plural(hours, "hour")} ${plural(mins, "minute")}`;
  const seconds = Math.floor((left % 60_000) / 1000);
  return `${mins} min ${String(seconds).padStart(2, "0")} s`;
}
