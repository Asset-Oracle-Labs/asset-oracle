import { test } from "node:test";
import assert from "node:assert/strict";
import { activityScore, isEngaged, poolWhole, setActivityScore, sortByActivity, type ActivityMap } from "../src/utils/marketActivity.ts";

const m = (id: string, onchainMarketId: string, participantCount = 0, totalStaked = "0") => ({ id, onchainMarketId, participantCount, totalStaked });
const E18 = 10n ** 18n;

test("engaged markets come first, busiest first", () => {
  const markets = [m("new", "40"), m("quiet", "10", 1, String(2n * E18)), m("busy", "20", 6, String(500n * E18)), m("old", "5")];
  assert.deepEqual(sortByActivity(markets, undefined, 18).map((x) => x.id), ["busy", "quiet", "new", "old"]);
});

test("recent stakes and comments lift a market", () => {
  const activity: ActivityMap = {
    "10": { stakes: 4, stakes24h: 4, lastStakeAt: "2026-12-11T15:00:00Z", comments: 2 },
    "20": { stakes: 4, stakes24h: 0, lastStakeAt: "2026-12-01T15:00:00Z", comments: 0 },
  };
  const markets = [m("old-crowd", "20", 3), m("fresh", "10", 3)];
  assert.deepEqual(sortByActivity(markets, activity, 18).map((x) => x.id), ["fresh", "old-crowd"]);
});

test("a comment alone counts as engagement", () => {
  const activity: ActivityMap = { "7": { stakes: 0, stakes24h: 0, lastStakeAt: null, comments: 1 } };
  assert.equal(isEngaged(m("a", "7"), activity, 18), true);
  assert.equal(isEngaged(m("b", "8"), activity, 18), false);
});

test("markets nobody has joined keep the given order", () => {
  const markets = [m("a", "1"), m("b", "3"), m("c", "2")];
  assert.deepEqual(sortByActivity(markets, undefined, 18).map((x) => x.id), ["b", "c", "a"]);
  const byId = (x: { id: string }, y: { id: string }) => x.id.localeCompare(y.id);
  assert.deepEqual(sortByActivity(markets, undefined, 18, byId).map((x) => x.id), ["a", "b", "c"]);
});

test("pool size reads the chain's decimals", () => {
  assert.equal(poolWhole("2000000", 6), 2);
  assert.equal(poolWhole(String(3n * E18), 18), 3);
  assert.equal(poolWhole("not a number", 18), 0);
  assert.ok(activityScore(m("x", "1", 0, "2000000"), undefined, 6) > 0);
});

test("a range set adds up its levels", () => {
  assert.equal(setActivityScore([m("a", "1", 1), m("b", "2", 2)], undefined, 18), 9);
});
