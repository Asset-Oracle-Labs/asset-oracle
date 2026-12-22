import test from "node:test";
import assert from "node:assert/strict";
import { SPORT_TABS } from "../src/utils/marketGroups.ts";
import { matchRows } from "../src/utils/matchCards.ts";

test("no Markets page sports tab is a paid-plan placeholder", () => {
  assert.ok(SPORT_TABS.every((tab) => tab.unavailable === undefined));
});

test("NFL half-time leader: one market, the two team names as options", () => {
  const market = (id: string, metric: string) => ({ id, question: "q", resolutionRule: { metric, targetValue: 0 } });
  const group = { key: "g", home: "Kansas City Chiefs", away: "Denver Broncos", closesAt: new Date(Date.now() + 3_600_000).toISOString(),
    markets: [market("1", "home_win"), market("2", "ht_margin")] } as never;
  const rows = matchRows(group);
  const half = rows.find((row) => row.key === "ht_margin");
  assert.ok(half);
  assert.equal(half.title, "Who will lead at half-time?");
  assert.deepEqual(half.options.map((option) => [option.label, option.yesSide]), [["Kansas City Chiefs", true], ["Denver Broncos", false]]);
  assert.ok(rows.some((row) => row.key === "home_win"));
});

test("Markets page Sports tabs: the sports Home doesn't cover (owner, 22 Dec 2026); sports found by their source", async () => {
  const { sportOf } = await import("../src/utils/marketGroups.ts");
  assert.deepEqual(SPORT_TABS.map((tab) => tab.label), ["Cricket", "Rugby", "Formula 1"]);
  const market = (sourceId: string) => ({ question: "Will X win?", resolutionRule: { sourceId, query: {} } });
  assert.equal(sportOf(market("cricketdata")), "cricket");
  assert.equal(sportOf(market("api-hockey")), "hockey");
  assert.equal(sportOf(market("api-mma")), "mma");
  assert.equal(sportOf(market("api-rugby")), "rugby");
  assert.equal(sportOf(market("jolpica-f1")), "formula-1");
});

test("Cricket card rows: winner with team names, runs and wickets over or under", () => {
  const market = (id: string, metric: string, targetValue: number) => ({ id, question: "q", resolutionRule: { sourceId: "cricketdata", metric, targetValue } });
  const group = { key: "g", home: "Sydney Sixers", away: "Perth Scorchers", closesAt: new Date(Date.now() + 3_600_000).toISOString(),
    markets: [market("1", "winner_side", 0), market("2", "home_runs", 165.5), market("3", "total_wickets", 12.5)] } as never;
  const rows = matchRows(group);
  assert.deepEqual(rows.map((row) => row.title), ["Who will win?", "Sydney Sixers runs: over or under 165.5?", "Wickets: over or under 12.5?"]);
  assert.deepEqual(rows[0]!.options.map((option) => option.label), ["Sydney Sixers", "Perth Scorchers"]);
});
