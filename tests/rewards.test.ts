import test from "node:test";
import assert from "node:assert/strict";
import { claimableNow, daysUntil, formatTokenAmount, lagosDate, percentOfBps, progressPercent, REFERRAL_STATE_LABEL } from "../src/utils/rewards.ts";

test("token amounts show at least two decimals and at most six", () => {
  assert.equal(formatTokenAmount("1250000", 6), "1.25");
  assert.equal(formatTokenAmount("1000000", 6), "1");
  assert.equal(formatTokenAmount("1234567891", 6), "1,234.567891");
  assert.equal(formatTokenAmount("500000000000000000", 18), "0.50");
  assert.equal(formatTokenAmount("nope", 6), "0");
  assert.equal(formatTokenAmount(null, 6), "0");
});

test("levels, progress and days", () => {
  assert.equal(percentOfBps(3000), "30%");
  assert.equal(progressPercent(7, 15), 47);
  assert.equal(progressPercent(20, 15), 100);
  assert.equal(progressPercent(3, 0), 0);
  assert.equal(daysUntil("2026-12-31T00:00:00Z", Date.parse("2026-12-21T12:00:00Z")), 10);
  assert.equal(daysUntil("2026-12-01T00:00:00Z", Date.parse("2026-12-21T12:00:00Z")), 0);
  assert.equal(lagosDate("2026-12-20T23:30:00Z"), "21 Dec 2026");
});

test("a week can be claimed only once posted, with a proof, after 24 hours", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  assert.equal(claimableNow({ status: "POSTED", claimableFrom: "2026-12-21T11:00:00Z", proof: ["0x1"] }, now), true);
  assert.equal(claimableNow({ status: "POSTED", claimableFrom: "2026-12-21T13:00:00Z", proof: ["0x1"] }, now), false);
  assert.equal(claimableNow({ status: "POSTED", claimableFrom: "2026-12-21T11:00:00Z", proof: [] }, now), true, "a week with one earner");
  assert.equal(claimableNow({ status: "CALCULATED", claimableFrom: null, proof: [] }, now), false);
});

test("every referral state has words for the ambassador", () => {
  assert.deepEqual(Object.keys(REFERRAL_STATE_LABEL).sort(), ["active", "flagged", "quiet", "waiting"]);
});
