import { test } from "node:test";
import assert from "node:assert/strict";
import { accessLine, planTotal } from "../src/utils/apiPlans.ts";

const starter = {
  name: "starter", label: "Starter", monthlyPrice: 15, dailyLimit: 10_000, perMinute: 120, maxKeysPerWallet: 5,
  prices: { "1": { amount: "7.50", amountAtomic: "7500000" }, "12": { amount: "150", amountAtomic: "150000000" } },
};

test("planTotal uses the server's exact price for each length", () => {
  assert.deepEqual(planTotal(starter, 1, 6), { amount: "7.50", atomic: 7_500_000n });
  assert.deepEqual(planTotal(starter, 12, 6), { amount: "150", atomic: 150_000_000n });
});

test("planTotal falls back to price x months when the server gives no price", () => {
  assert.deepEqual(planTotal({ ...starter, prices: null }, 3, 6), { amount: "45", atomic: 45_000_000n });
  assert.deepEqual(planTotal({ ...starter, prices: null }, 3, null), { amount: "45", atomic: null });
});

test("accessLine describes what a plan sees", () => {
  assert.equal(accessLine({ historyDays: 7, oddsDelayMinutes: 60, indicatorDelayHours: 24 }), "7 days of history · crowd odds 1 hour behind, indicators 24 hours behind");
  assert.equal(accessLine({ historyDays: 90, oddsDelayMinutes: 0, indicatorDelayHours: 0 }), "Live data · 90 days of history");
  assert.equal(accessLine({ historyDays: null, oddsDelayMinutes: 0, indicatorDelayHours: 0 }), "Live data · Full history");
  assert.equal(accessLine(undefined), "");
});
