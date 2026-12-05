import { strict as assert } from "node:assert";
import { test } from "node:test";
import { disputeWindowText, durationLeft } from "../src/utils/disputeWindow.ts";

test("dispute window text for every stage", () => {
  const base = { disputed: false, windowSeconds: 3 * 3600, deposit: "5 USDT" };
  assert.match(disputeWindowText({ ...base, stage: null, status: 0 }), /3 hours to dispute it once with a refundable deposit of 5 USDT/);
  assert.match(disputeWindowText({ ...base, stage: 1, status: 1 }), /Opens when the validators agree/);
  assert.match(disputeWindowText({ ...base, stage: 3, status: 1 }), /reviewing the result again/);
  assert.match(disputeWindowText({ ...base, stage: 4, status: 1 }), /No one disputed/);
  assert.match(disputeWindowText({ ...base, disputed: true, stage: null, status: 3 }), /was disputed/);
  assert.match(disputeWindowText({ ...base, stage: null, status: 4 }), /refunded/);
  assert.equal(durationLeft(130 * 60_000), "2 h 10 min");
  assert.equal(durationLeft(30_000), "under a minute");
});
