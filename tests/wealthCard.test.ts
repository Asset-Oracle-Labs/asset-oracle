import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { billionsShort, billionsText, wealthPanelOf, wealthPhotoOf } from "../src/utils/wealthPanel.ts";

test("Wealth card: the person's name and the week's line, never the market's YES/NO target of 1", () => {
  const model = wealthPanelOf("official-release", { officialUrl: "https://www.forbes.com/profile/aliko-dangote/", person: "aliko-dangote", lineBillions: 28.6 });
  assert.ok(model);
  assert.equal(model.title, "Aliko Dangote");
  // Owner, 26 Dec 2026: one short tag, the name on one line beside the photo, no subtitle.
  assert.equal(model.tag, "Net worth · Forbes");
  assert.equal(model.source, "");
  assert.equal(model.subtitle, "");
  assert.equal(model.variant, "wealth");
  assert.deepEqual(model.headline, { label: "Line", value: "$28.6B" });
  assert.equal(model.targetText, "$28.6 billion");
  assert.equal(model.trendQuery, undefined, "no chart: there is no free net-worth feed");
  assert.equal(wealthPanelOf("official-release", { person: "abdul-samad-rabiu", lineBillions: 11 })?.title, "Abdul Samad Rabiu");
  assert.equal(billionsText(1.25), "$1.25 billion");
  assert.equal(billionsText(400), "$400 billion");
  assert.equal(billionsShort(400), "$400B");
});

test("Wealth card: only a validator-decided market with a person and a line", () => {
  assert.equal(wealthPanelOf("official-release", { officialUrl: "https://nigerianstat.gov.ng/" }), null, "an NBS release");
  assert.equal(wealthPanelOf("official-release", { person: "elon-musk" }), null, "no line");
  assert.equal(wealthPanelOf("official-release", { person: "elon-musk", lineBillions: 0 }), null);
  assert.equal(wealthPanelOf("coingecko", { person: "elon-musk", lineBillions: 400 }), null);
});

test("Wealth card: the data panel uses it before any other RWA layout", () => {
  const panel = readFileSync("src/components/MarketDataPanel.tsx", "utf8");
  assert.match(panel, /const wealth = wealthPanelOf\(source, query\);\n  if \(wealth\) return \{ \.\.\.wealth, accent: ACCENTS\[kind\] \};/);
});

test("Wealth card: a person shows initials until their photo is added to public/people", () => {
  assert.equal(wealthPhotoOf("official-release", { person: "aliko-dangote", lineBillions: 28.6 }), null);
  const card = readFileSync("src/components/MarketCard.tsx", "utf8");
  assert.match(card, /const wealthPhoto = wealthPhotoOf\(/);
});
