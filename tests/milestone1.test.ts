import { test } from "node:test";
import assert from "node:assert/strict";
import { breakLengthLabel, riskNoticeAccepted, RISK_NOTICE_KEY } from "../src/utils/responsiblePlay.ts";
import { gasDaysLabel } from "../src/utils/gasDays.ts";

test("break lengths read naturally", () => {
  assert.deepEqual([1, 7, 30, 182, 365, 1825].map(breakLengthLabel), ["24 hours", "7 days", "30 days", "6 months", "1 year", "5 years"]);
});

test("the risk notice is remembered per browser, and storage errors ask again", () => {
  assert.equal(riskNoticeAccepted({ getItem: (key: string) => (key === RISK_NOTICE_KEY ? "yes" : null) }), true);
  assert.equal(riskNoticeAccepted({ getItem: () => null }), false);
  assert.equal(riskNoticeAccepted({ getItem: () => { throw new Error("blocked"); } }), false);
  assert.equal(riskNoticeAccepted(null), false);
});

test("gas dashboard labels flag low and short-lived wallets", () => {
  assert.deepEqual(gasDaysLabel(2.5, false), { text: "About 2.5 days left", tone: "bad" });
  assert.deepEqual(gasDaysLabel(5, false), { text: "About 5 days left", tone: "warn" });
  assert.deepEqual(gasDaysLabel(30, false), { text: "About 30 days left", tone: "ok" });
  assert.deepEqual(gasDaysLabel(null, false), { text: "Days left: measuring", tone: "ok" });
  assert.deepEqual(gasDaysLabel(30, true), { text: "Low now", tone: "bad" });
});
