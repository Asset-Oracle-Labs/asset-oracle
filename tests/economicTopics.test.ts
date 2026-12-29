import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFileSync } from "node:fs";
import { ECONOMIC_DATA_TOPICS, economicDataTopicOf } from "../src/utils/economicTopics.ts";

test("every FRED series a market template reads has a designed badge", () => {
  // The series in the backend's FRED templates (config/market-generation-templates.json, 29 Dec 2026), minus the drawn
  // oil barrel (WTI, Brent), the volatility gauge (VIX) and the petrol photo (logos).
  const series = ["DFEDTARU", "A191RL1Q225SBEA", "CPIAUCNS", "CPILFENS", "PPIFIS", "UNRATE", "PAYEMS", "JTSJOL", "RSAFS", "INDPRO",
    "ICSA", "CCSA", "WEI", "MORTGAGE30US", "MORTGAGE15US", "STLFSI4", "DGS10", "DGS3MO", "DGS5", "DGS30", "T10Y2Y", "T10YIE",
    "T5YIE", "SOFR", "DGS2"];
  for (const id of series) assert.ok(economicDataTopicOf(id), id);
});

test("matching ignores case and spaces, and unknown series get nothing", () => {
  assert.equal(economicDataTopicOf(" dgs2 "), "treasury-2y");
  assert.equal(economicDataTopicOf("CPIAUCNS"), "inflation");
  assert.equal(economicDataTopicOf("GASREGW"), null);
  assert.equal(economicDataTopicOf(""), null);
});

test("every badge file exists", () => {
  for (const topic of new Set(Object.values(ECONOMIC_DATA_TOPICS))) {
    assert.ok(existsSync(new URL(`../public/economics/${topic}.webp`, import.meta.url)), topic);
  }
});

test("each badge has a label", () => {
  const source = readFileSync(new URL("../src/components/EconomicIcon.tsx", import.meta.url), "utf8");
  for (const topic of new Set(Object.values(ECONOMIC_DATA_TOPICS))) {
    assert.ok(source.includes(`"${topic}":`) || source.includes(` ${topic}:`), topic);
  }
});
