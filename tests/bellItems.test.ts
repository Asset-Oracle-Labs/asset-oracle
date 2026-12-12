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
