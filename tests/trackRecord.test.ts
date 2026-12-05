import { strict as assert } from "node:assert";
import { test } from "node:test";
import { durationText, percentText, quickRoundsScore, recentMonths, seatRow } from "../src/utils/trackRecord.ts";

test("durations and percents read naturally", () => {
  assert.equal(durationText(45 * 60), "45 min");
  assert.equal(durationText(130 * 60), "2 h 10 min");
  assert.equal(durationText(76 * 3600), "3 d 4 h");
  assert.equal(durationText(null), "–");
  assert.equal(percentText(78), "78%");
  assert.equal(percentText(66.66), "66.7%");
  assert.equal(percentText(null), "–");
});

test("recent months, newest first", () => {
  assert.deepEqual(recentMonths(new Date(Date.UTC(2026, 0, 15)), 3), ["2026-01", "2025-12", "2025-11"]);
});

test("validator seats V1 to V5 show who did not vote", () => {
  const row = seatRow([{ seat: 1 }, { seat: 3 }, { seat: null }]);
  assert.deepEqual(row.map((item) => [item.seat, Boolean(item.vote)]), [[1, true], [2, false], [3, true], [4, false], [5, false]]);
});

test("Quick Rounds score: bigger pool vs the winning side; one-sided or level rounds don't count", () => {
  const score = quickRoundsScore([
    { upPool: 10n, downPool: 5n, state: 4 },
    { upPool: 10n, downPool: 5n, state: 5 },
    { upPool: 3n, downPool: 3n, state: 4 },
    { upPool: 0n, downPool: 5n, state: 5 },
    { upPool: 5n, downPool: 2n, state: 1 },
  ]);
  assert.deepEqual(score, { settled: 4, scored: 2, right: 1 });
});
