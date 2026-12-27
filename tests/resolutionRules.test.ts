import { test } from "node:test";
import assert from "node:assert/strict";
import { botFreshness, missingReadingText, tieRuleText } from "../src/utils/resolutionRules.ts";

test("tie rule follows the comparison", () => {
  assert.match(tieRuleText({ comparison: "ABOVE", targetValue: 100000, currency: "USD" })!, /exactly 100,000 USD counts as NO/);
  assert.match(tieRuleText({ comparison: "AT_LEAST", targetValue: 3.5 })!, /counts as YES/);
  assert.match(tieRuleText({ comparison: "BELOW", targetValue: 2 })!, /counts as NO/);
  assert.equal(tieRuleText({ comparison: "EQUALS", targetValue: 1 }), null);
});

test("missing-reading rule depends on the source", () => {
  assert.match(missingReadingText("rwapipe"), /stored readings/);
  assert.match(missingReadingText("coinmarketcap-rwa"), /no history/);
  assert.match(missingReadingText("mansa"), /within 50 minutes/);
  assert.match(missingReadingText("ngnmarket"), /before the next trading session/);
  assert.doesNotMatch(missingReadingText("coinmarketcap-rwa"), /stored readings/);
  assert.match(missingReadingText("coingecko"), /source's own records/);
});

test("bot freshness: recent is ok, old or failing is late, missing is unknown", () => {
  const now = Date.parse("2026-12-22T17:00:00Z");
  assert.deepEqual(botFreshness("2026-12-22T16:57:00Z", true, now), { tone: "ok", text: "Resolution bot active 3 min ago" });
  assert.equal(botFreshness("2026-12-22T15:00:00Z", true, now).tone, "late");
  assert.equal(botFreshness("2026-12-22T16:59:00Z", false, now).tone, "late");
  assert.equal(botFreshness(null, null, now).tone, "unknown");
});
