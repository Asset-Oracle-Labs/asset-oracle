import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryRing, filterPositions, positionValue } from "../src/utils/positionFilters.ts";

const base = { managerAddress: "0x1", claimed: false, tokenDecimals: 6, claimableAmount: "0", outcome: 0, noStake: "0" };
const open = { ...base, marketId: 1, question: "Bitcoin above 100k", yesStake: "10", status: 0, timestamp: "2026-12-20T00:00:00Z" };
const tiny = { ...base, marketId: 2, question: "ETH above 4k", yesStake: "0.5", status: 0, timestamp: "2026-12-21T00:00:00Z" };
const settled = { ...base, marketId: 3, question: "Gold above 2700", yesStake: "5", status: 3, outcome: 1, payoutAmount: "12", timestamp: "2026-12-19T00:00:00Z" };

test("value is the payout once settled, else the stake", () => {
  assert.equal(positionValue(open), 10);
  assert.equal(positionValue(settled), 12);
});

test("filters by state, search and small positions, and sorts", () => {
  const all = [open, tiny, settled];
  assert.deepEqual(filterPositions(all, { state: "All", sort: "Newest", query: "", hideSmall: false }).shown.map((p) => p.marketId), [2, 1, 3]);
  assert.deepEqual(filterPositions(all, { state: "Open", sort: "Value", query: "", hideSmall: true }), { shown: [open], hiddenSmall: 1 });
  assert.deepEqual(filterPositions(all, { state: "Resolved", sort: "Newest", query: "", hideSmall: true }).shown.map((p) => p.marketId), [3]);
  assert.deepEqual(filterPositions(all, { state: "All", sort: "Value", query: "gold", hideSmall: false }).shown.map((p) => p.marketId), [3]);
});

test("category ring shares add to 100 and start at the top", () => {
  const ring = categoryRing([{ category: "Crypto", settled: 9 }, { category: "RWA", settled: 3 }, { category: "Sports", settled: 0 }]);
  assert.equal(ring.length, 2);
  assert.equal(ring[0].category, "Crypto");
  assert.equal(ring[0].dashOffset, 25);
  assert.equal(Math.round(ring[0].share + ring[1].share), 100);
  assert.equal(ring[1].dashOffset, -50);
  assert.deepEqual(categoryRing([]), []);
});
