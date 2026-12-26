import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { billionsText, wealthPanelOf } from "../src/utils/wealthPanel.ts";

test("Wealth card: the person's name and the week's line, never the market's YES/NO target of 1", () => {
  const model = wealthPanelOf("official-release", { officialUrl: "https://www.forbes.com/profile/aliko-dangote/", person: "aliko-dangote", lineBillions: 28.6 });
  assert.ok(model);
  assert.equal(model.title, "Aliko Dangote");
  assert.equal(model.tag, "NET WORTH");
  assert.equal(model.source, "FORBES");
  assert.deepEqual(model.headline, { label: "Line · above", value: "$28.6 billion" });
  assert.equal(model.trendQuery, undefined, "no chart: there is no free net-worth feed");
  assert.equal(wealthPanelOf("official-release", { person: "abdul-samad-rabiu", lineBillions: 11 })?.title, "Abdul Samad Rabiu");
  assert.equal(billionsText(1.25), "$1.25 billion");
  assert.equal(billionsText(400), "$400 billion");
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
