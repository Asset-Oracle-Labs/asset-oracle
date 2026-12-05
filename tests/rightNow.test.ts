import { strict as assert } from "node:assert";
import { test } from "node:test";
import { leftLabel, timeGonePercent, urgencyOf } from "../src/utils/rightNow.ts";

const now = Date.parse("2026-12-05T22:00:00Z");
const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();

test("colour follows time left: hot under 30 min, warm under 1 h, mild under a day, calm after", () => {
  assert.equal(urgencyOf(at(14), now), "hot");
  assert.equal(urgencyOf(at(42), now), "warm");
  assert.equal(urgencyOf(at(130), now), "mild");
  assert.equal(urgencyOf(at(60 * 30), now), "calm");
  assert.equal(urgencyOf(undefined, now), "calm");
});

test("countdown text and the time-gone bar", () => {
  assert.equal(leftLabel(at(14), now), "14m left");
  assert.equal(leftLabel(at(130), now), "2h 10m left");
  assert.equal(leftLabel(at(60 * 28), now), "1d 4h left");
  assert.equal(timeGonePercent(at(6 * 60), now), 75);
  assert.equal(timeGonePercent(at(60 * 48), now), 0);
});
