import assert from "node:assert/strict";
import { test } from "node:test";
import { statsByCategory, statsCategoryOf } from "../src/utils/statsCategories.ts";
import type { StatsResultMarket } from "../src/markets/marketApi.ts";

const market = (over: Partial<StatsResultMarket>): StatsResultMarket => ({
  question: "q", description: null, category: "Digital Assets", closesAt: null, sport: null, origin: "AUTOMATED",
  resolutionRule: { sourceId: "coingecko", metric: "price", query: {} }, community: false, ...over,
});

test("My stats counts results under the Home categories, Community first", () => {
  assert.equal(statsCategoryOf(market({})).key, "crypto");
  assert.equal(statsCategoryOf(market({ category: "Sports" })).key, "sports");
  assert.equal(statsCategoryOf(market({ category: "Regional", resolutionRule: { sourceId: "afriflux", query: {} } })).key, "rwa");
  assert.equal(statsCategoryOf(market({ category: "Regional", resolutionRule: { sourceId: "wikipedia", query: {} } })).key, "culture");
  assert.equal(statsCategoryOf(market({ category: "Digital Assets", community: true })).key, "community");
  assert.equal(statsCategoryOf(null).key, "other");
});

test("rows follow the Home names, sorted by settled results, with subcategory counts", () => {
  const rows = statsByCategory({
    categories: [],
    results: [
      { marketId: "1", won: true, market: market({}) },
      { marketId: "2", won: false, market: market({}) },
      { marketId: "3", won: true, market: market({ category: "Sports", sport: "tennis" }) },
      { marketId: "4", won: true, market: null },
    ],
  });
  assert.deepEqual(rows.map((row) => [row.label, row.wins, row.settled]), [["Crypto", 1, 2], ["Sports", 1, 1], ["Other", 1, 1]]);
  assert.deepEqual(rows[1].subcategories.map((sub) => [sub.label, sub.wins, sub.settled]), [["Tennis", 1, 1]]);
});

test("an older API without results still shows its categories, with Digital Assets named Crypto", () => {
  const rows = statsByCategory({ categories: [{ category: "Digital Assets", settled: 3, wins: 2 }, { category: "Sports", settled: 1, wins: 1 }] });
  assert.deepEqual(rows.map((row) => row.label), ["Crypto", "Sports"]);
});
