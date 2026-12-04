import { test } from "node:test";
import assert from "node:assert/strict";
import { countdownText, crowdFavourite, groupByMatch, matchRows, type MatchMarket } from "../src/utils/matchCards.ts";

const market = (id: string, metric: string, oddsYes: number | null, targetValue = 1): MatchMarket => ({
  id, question: `Q ${metric}`, closesAt: "2026-12-06T19:50:00Z", sport: "football", oddsYes,
  resolutionRule: { sourceId: "football-data", metric, targetValue, query: { matchId: 42, homeTeam: "Real Madrid", awayTeam: "Arsenal", competition: "UEFA Champions League" } },
});

test("markets on one match become one card; others stay single", () => {
  const other = { ...market("x", "home_win", 50), resolutionRule: { sourceId: "coingecko", metric: "price", targetValue: 1, query: {} } };
  const { groups, singles } = groupByMatch([market("a", "home_win", 48), market("b", "away_win", 31), other]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].home, "Real Madrid");
  assert.deepEqual(singles.map((item) => item.id), ["x"]);
});

test("rows follow the card: winner, goals, both score, half-time, clean sheet", () => {
  const { groups } = groupByMatch([
    market("a", "home_win", 48), market("b", "away_win", 31), market("c", "total_goals", 55, 2.5),
    market("d", "both_teams_score", 60), market("e", "home_lead_ht", 38), market("f", "away_lead_ht", 27), market("g", "clean_sheet", 35),
  ]);
  const rows = matchRows(groups[0]);
  assert.deepEqual(rows.map((row) => row.title), [
    "Who will win?", "Goals: over or under 2.5?", "Both teams to score?", "Who leads at half-time?", "Will there be a clean sheet?",
  ]);
  assert.deepEqual(rows[0].options.map((option) => [option.label, option.yesSide, option.percent]), [["Real Madrid", true, 48], ["Arsenal", true, 31]]);
  assert.deepEqual(rows[1].options.map((option) => [option.label, option.yesSide, option.percent]), [["Over", true, 55], ["Under", false, 45]]);
  assert.deepEqual(crowdFavourite(groups[0]), { label: "Real Madrid to win", percent: 48 });
});

test("no crowd favourite before anyone picks", () => {
  const { groups } = groupByMatch([market("a", "home_win", null), market("b", "away_win", null)]);
  assert.equal(crowdFavourite(groups[0]), null);
});

test("countdown: days and hours, then hours and minutes, then seconds in the last hour", () => {
  const now = 0;
  assert.equal(countdownText((2 * 24 + 4) * 3_600_000 + 60_000, now), "2 days 4 hours");
  assert.equal(countdownText(3 * 3_600_000 + 12 * 60_000, now), "3 hours 12 minutes");
  assert.equal(countdownText(4 * 60_000 + 9_000, now), "4 min 09 s");
  assert.equal(countdownText(-1, now), null);
});
