import { test } from "node:test";
import assert from "node:assert/strict";
import { conditionText, oddsPath } from "../src/utils/marketInsights.ts";

test("how this settles: plain condition sentences", () => {
  const base = { sourceId: "open-meteo", metric: "daily.temperature_2m_max.0", observationTime: "2026-12-06T23:30:00Z" };
  assert.equal(conditionText({ ...base, comparison: "ABOVE", targetValue: 31.5, currency: "°C" }), "the value is above 31.5 °C");
  assert.equal(conditionText({ ...base, comparison: "EQUALS", targetValue: 1 }), "the source reports YES");
});

test("odds chart path spans the width and clamps to 0-100", () => {
  assert.equal(oddsPath([0, 100], 300, 80), "M0.0,80.0 L300.0,0.0");
  assert.equal(oddsPath([50], 300, 80), "");
  assert.equal(oddsPath([150, -5], 100, 10), "M0.0,0.0 L100.0,10.0");
});
