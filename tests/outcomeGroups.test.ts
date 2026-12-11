import { test } from "node:test";
import assert from "node:assert/strict";
import { groupByOutcome, isRangeMarket, optionLabel, outcomeKeyOf, type OutcomeMarket } from "../src/utils/outcomeGroups.ts";

const level = (id: string, targetValue: number, oddsYes: number | null, closesAt = "2026-12-14T05:00:10Z"): OutcomeMarket => ({
  id, question: `Will Bitcoin trade above ${targetValue} USD one week from now?`, closesAt, oddsYes,
  resolutionRule: { sourceId: "coingecko", comparison: "ABOVE", targetValue, currency: "USD", query: { coinId: "bitcoin", groupKey: "range:BTC", groupTitle: "Where will Bitcoin be in one week?" } },
});

test("a range set becomes one card, highest level first; other markets stay single", () => {
  const plain: OutcomeMarket = { id: "x", question: "Q", closesAt: "2026-12-14T05:00:00Z", resolutionRule: { query: { coinId: "ethereum" } } };
  const { groups, singles } = groupByOutcome([level("a", 96000, 70), level("b", 104000, 20), level("c", 100000, 45), plain]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].title, "Where will Bitcoin be in one week?");
  assert.deepEqual(groups[0].options.map((option) => option.label), ["Above $104,000", "Above $100,000", "Above $96,000"]);
  assert.deepEqual(groups[0].options.map((option) => option.percent), [20, 45, 70]);
  assert.deepEqual(singles.map((market) => market.id), ["x"]);
});

test("each week's set is its own group, and a lone level stays a normal card", () => {
  const { groups, singles } = groupByOutcome([level("a", 1, 50), level("b", 2, 50), level("c", 3, 50, "2026-12-21T05:00:00Z")]);
  assert.equal(groups.length, 1);
  assert.deepEqual(singles.map((market) => market.id), ["c"]);
  assert.equal(outcomeKeyOf({ id: "z", question: "Q", closesAt: "2026-12-14T05:00:00Z" }), null);
});

test("currency levels name the currency", () => {
  const fx: OutcomeMarket = { id: "n", question: "Q", closesAt: "2026-12-14T23:30:00Z", resolutionRule: { comparison: "ABOVE", targetValue: 1520, currency: "NGN", query: { groupKey: "range:USD-NGN" } } };
  assert.equal(optionLabel(fx), "Above 1,520 NGN");
});

test("only sets whose groupKey starts with range: are range markets", () => {
  const rule = (groupKey?: string) => ({ id: "1", question: "q", closesAt: "2026-12-14T00:00:00Z", resolutionRule: { query: groupKey === undefined ? {} : { groupKey } } });
  assert.equal(isRangeMarket(rule("range:BTC:2026-12-14")), true);
  assert.equal(isRangeMarket(rule("RANGE:ETH:2026-12-14")), true);
  assert.equal(isRangeMarket(rule("election:2027")), false);
  assert.equal(isRangeMarket(rule()), false);
  assert.equal(isRangeMarket({ id: "2", question: "q", closesAt: "2026-12-14T00:00:00Z" }), false);
});
