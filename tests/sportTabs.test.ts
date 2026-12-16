import test from "node:test";
import assert from "node:assert/strict";
import { SPORT_TABS } from "../src/utils/marketGroups.ts";
import { matchRows } from "../src/utils/matchCards.ts";

test("tennis is a live tab, not a paid-plan placeholder (owner, 16 Dec 2026)", () => {
  const tennis = SPORT_TABS.find((tab) => tab.key === "tennis");
  assert.ok(tennis);
  assert.equal(tennis.unavailable, undefined);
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
