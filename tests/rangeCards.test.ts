import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildRangeSets, endedBetween, formatRangeValue, ladderRows, openValueOf, rangeAssetOf, rangeQuestion, shortTimeLeft, type RangeMarket,
} from "../src/utils/rangeCards.ts";

const level = (id: string, targetValue: number, oddsYes: number | null, extra: Partial<RangeMarket> = {}, groupKey = "range:BTC", currency = "USD"): RangeMarket => ({
  id, question: `Will Bitcoin trade above ${targetValue} USD one week from now?`, closesAt: "2026-12-17T05:00:10Z", resolvesAt: "2026-12-17T05:15:00Z", oddsYes,
  totalStaked: "1000000",
  resolutionRule: { sourceId: "coingecko", comparison: "ABOVE", targetValue, currency, query: { coinId: "bitcoin", groupKey, groupTitle: "Where will Bitcoin be in one week?", snapshot: { value: 92400 } } },
  ...extra,
});

test("a range card names its asset, never its category", () => {
  assert.deepEqual(rangeAssetOf(level("a", 1, 1)), { key: "BTC", name: "Bitcoin", ticker: "BTC", accent: "#F7931A" });
  assert.equal(rangeAssetOf(level("n", 1, 1, {}, "range:USD-NGN:2026-12-17", "NGN")).name, "Dollar to naira");
  assert.equal(rangeAssetOf({ id: "x", question: "q", closesAt: "", resolutionRule: { query: { groupKey: "range:DOGE" } } }, "Where will Doge be?").name, "Where will Doge be?");
});

test("levels and prices read in their own money", () => {
  assert.equal(formatRangeValue(92400, "USD"), "$92,400");
  assert.equal(formatRangeValue(0.04123, "USD"), "$0.0412");
  assert.equal(formatRangeValue(1452, "NGN"), "₦1,452");
  assert.equal(formatRangeValue(11.05, "GHS"), "₵11.05");
  assert.equal(formatRangeValue(129.4, "KES"), "KSh 129.4");
  assert.equal(formatRangeValue(18.2, "EUR"), "18.2 EUR");
});

test("the question names the day the set is decided", () => {
  assert.equal(rangeQuestion("Where will Bitcoin be in one week?", "2026-12-17T05:15:00Z", "UTC"), "Where will Bitcoin be on Thu 17 Dec?");
  assert.equal(rangeQuestion("Something else?", "2026-12-17T05:15:00Z", "UTC"), "Something else?");
});

test("each week's set is one card, highest level first; a lone level is still a card", () => {
  const sets = buildRangeSets([level("a", 96000, 31), level("b", 100000, 14), level("c", 92000, 54), level("d", 3000, 50, { closesAt: "2026-12-24T05:00:00Z" }, "range:ETH")]);
  assert.equal(sets.length, 2);
  assert.deepEqual(sets[0]!.markets.map((market) => market.id), ["b", "a", "c"]);
  assert.equal(sets[1]!.asset.key, "ETH");
});

test("open: a line shows where the price stood, below the levels it had not reached", () => {
  const markets = [level("b", 100000, 14), level("a", 96000, 31), level("c", 92000, 54), level("e", 89000, 76)];
  assert.equal(openValueOf(markets), 92400);
  const rows = ladderRows(markets, { openValue: 92400, settled: false });
  assert.deepEqual(rows.map((row) => row.kind === "line" ? row.text : `${row.label} ${row.percent}`),
    ["Above $100,000 14", "Above $96,000 31", "Open $92,400", "Above $92,000 54", "Above $89,000 76"]);
  assert.equal(ladderRows(markets, { openValue: null, settled: false }).length, 4);
});

test("settled: YES levels below the line, and where the price ended", () => {
  const markets = [level("a", 660, null), level("b", 640, null), level("c", 610, null), level("d", 590, null)];
  const outcomes = new Map([["a", 2], ["b", 2], ["c", 1], ["d", 1]]);
  const rows = ladderRows(markets, { openValue: 612, outcomes, settled: true });
  assert.deepEqual(rows.map((row) => row.kind === "line" ? row.text : row.result), ["NO", "NO", "Ended here", "YES", "YES"]);
  assert.equal(endedBetween(rows), "$610 – $640");
  const allYes = ladderRows(markets, { openValue: null, outcomes: new Map(markets.map((m) => [m.id, 1])), settled: true });
  assert.equal(endedBetween(allYes), "Above $660");
  const mixed = ladderRows(markets, { openValue: null, outcomes: new Map([["a", 1], ["b", 2], ["c", 1], ["d", 3]]), settled: true });
  assert.equal(mixed.some((row) => row.kind === "line"), false);
  assert.equal(endedBetween(mixed), null);
});

test("time left is short enough for the card's corner", () => {
  const now = Date.UTC(2026, 11, 11, 12, 0, 0);
  assert.equal(shortTimeLeft(now + (5 * 1440 + 18 * 60 + 5) * 60_000, now), "5d 18h left");
  assert.equal(shortTimeLeft(now + 200 * 60_000, now), "3h 20m left");
  assert.equal(shortTimeLeft(now + 30_000, now), "1m left");
  assert.equal(shortTimeLeft(now - 1, now), null);
});
