import { test } from "node:test";
import assert from "node:assert/strict";
import { feedItem } from "../src/utils/bellItems.ts";

const base = { key: "k", at: "2026-12-12T10:00:00Z", chainId: 42421, marketId: "357", question: "Will BNB trade above 450 USD at resolution?", amount: null, outcome: null, points: null, pointsFor: null } as const;

test("the bell says money was paid, never that it is waiting to be claimed", () => {
  const paid = feedItem({ ...base, kind: "paid", amount: "12.5" });
  assert.match(paid.title, /^You won: 12\.5 \S+ paid to your wallet$/);
  assert.equal(paid.detail, "#357 Will BNB trade above 450 USD at resolution?");
  assert.equal(paid.marketId, 357);
  assert.match(feedItem({ ...base, kind: "refunded", amount: "3" }).title, /^Refunded: 3 \S+ back in your wallet$/);
  assert.equal(feedItem({ ...base, kind: "result", outcome: "NO" }).title, "Result in: NO. Not your pick this time");
});

test("points show the amount and what they were for", () => {
  const item = feedItem({ ...base, kind: "points", marketId: null, question: null, points: 30, pointsFor: "refunded predictions" });
  assert.equal(item.title, "+30 points");
  assert.equal(item.detail, "For refunded predictions");
  assert.equal(item.page, "Portfolio");
});

test("a refund says why the market was refunded, under the refund line", () => {
  const cases = [
    ["one_sided", "The market didn't get enough predictions on both sides, so there was nobody to win from."],
    ["invalid", "The validators couldn't confirm a YES or NO result."],
    ["cancelled", "The market was cancelled before it closed."],
    ["timed_out", "No final result came within 30 days of the market closing."],
  ] as const;
  for (const [refundReason, words] of cases) {
    const item = feedItem({ ...base, kind: "refunded", amount: "10", refundReason });
    assert.match(item.title, /^Refunded: 10 \S+ back in your wallet$/);
    assert.equal(item.reason, words);
    assert.equal(item.marketId, 357, "tapping it opens the market");
  }
});

test("a refund without a known reason, and a win, show no reason line", () => {
  assert.equal(feedItem({ ...base, kind: "refunded", amount: "3", refundReason: null }).reason, undefined);
  assert.equal(feedItem({ ...base, kind: "refunded", amount: "3" }).reason, undefined);
  assert.equal(feedItem({ ...base, kind: "paid", amount: "12.5", refundReason: "invalid" }).reason, undefined);
});
