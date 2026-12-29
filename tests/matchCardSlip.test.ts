import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cardWeight, pickProblem, picksFromMasks, slipMasks, togglePick, type CardPick } from "../src/utils/matchCardSlip.ts";

const pick = (questionIndex: number, yes = true, label = `q${questionIndex}`): CardPick => ({ rowKey: "r", rowTitle: "Row", label, questionIndex, yes });

test("weights double with each pick up to 64", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 10].map(cardWeight), [1, 2, 4, 8, 16, 32, 64, 64]);
});

test("pressing an answer adds, removes or replaces picks the way the contract allows", () => {
  const groups = new Map([[0, 1], [1, 1], [2, 1], [3, 0]]);
  let slip = togglePick([], pick(0), groups).picks;
  slip = togglePick(slip, pick(1), groups).picks; // Draw replaces Home in the same Win row
  assert.deepEqual(slip.map((p) => p.questionIndex), [1]);
  slip = togglePick(slip, pick(3, true), groups).picks;
  slip = togglePick(slip, pick(3, false), groups).picks; // Under replaces Over on one question
  assert.deepEqual(slip.map((p) => [p.questionIndex, p.yes]), [[1, true], [3, false]]);
  slip = togglePick(slip, pick(3, false), groups).picks; // press again to take it off
  assert.deepEqual(slip.map((p) => p.questionIndex), [1]);
});

test("a slip takes up to 10 picks and gives the contract's masks", () => {
  let slip: CardPick[] = [];
  for (let i = 10; i < 20; i++) slip = togglePick(slip, pick(i, i % 2 === 0), new Map()).picks;
  assert.equal(togglePick(slip, pick(30), new Map()).error, "A slip takes up to 10 picks.");
  assert.equal(pickProblem(slip), null);
  assert.equal(pickProblem([]), "Pick at least one market.");
  const masks = slipMasks([pick(0), pick(127, false)]);
  assert.equal(masks.picked, 1n | (1n << 127n));
  assert.equal(masks.yes, 1n);
});

test("a placed slip's picks are read back from its masks", () => {
  const rows = [
    { title: "Win", answers: [{ label: "Aston Villa", questionIndex: 0, yes: true }, { label: "Draw", questionIndex: 1, yes: true }, { label: "Leeds", questionIndex: 2, yes: true }] },
    { title: "GG / NG", answers: [{ label: "GG", questionIndex: 3, yes: true }, { label: "NG", questionIndex: 3, yes: false }] },
  ];
  const { picked, yes } = slipMasks([
    { rowKey: "w", rowTitle: "Win", label: "Aston Villa", questionIndex: 0, yes: true },
    { rowKey: "g", rowTitle: "GG / NG", label: "NG", questionIndex: 3, yes: false },
    { rowKey: "x", rowTitle: "?", label: "?", questionIndex: 9, yes: true },
  ]);
  assert.deepEqual(picksFromMasks(rows, picked, yes), [
    { market: "Win", pick: "Aston Villa" },
    { market: "GG / NG", pick: "NG" },
    { market: "Market 10", pick: "Yes" },
  ]);
});

test("a slip's own page address carries only the card and slip numbers, and reads back", async () => {
  const { parseSlipLink, slipLinkPath } = await import("../src/utils/matchCardSlip.ts");
  assert.equal(slipLinkPath("42", 7n), "/match-cards/slip/42/7");
  assert.deepEqual(parseSlipLink("/match-cards/slip/42/7"), { cardKey: "42", slipId: 7n });
  assert.deepEqual(parseSlipLink("/match-cards/slip/42/7/"), { cardKey: "42", slipId: 7n });
  for (const other of ["/match-cards", "/match-cards/slip/42", "/match-cards/slip/abc/7", "/match-cards/slip/42/7/x", "/match-cards/slip/42/0x7", "/markets/42"]) {
    assert.equal(parseSlipLink(other), null, other);
  }
});

test("a slip shows what it came to once the card has ended", async () => {
  const { slipOutcome } = await import("../src/utils/matchCardSlip.ts");
  const card = (status: number, noWinners = false) => ({ status, noWinners });
  // Still open or waiting for results
  assert.equal(slipOutcome(0, card(1)), "Placed");
  assert.equal(slipOutcome(0, card(2)), "Placed");
  assert.equal(slipOutcome(0, null), "Placed");
  // Settled: the contract's own mark
  assert.equal(slipOutcome(1, card(4)), "Won");
  assert.equal(slipOutcome(2, card(4)), "Lost");
  assert.equal(slipOutcome(3, card(4)), "Refunded");
  // Nobody won, or the card was refunded or cancelled: every stake came back, though the slip was never marked
  assert.equal(slipOutcome(2, card(4, true)), "Refunded");
  assert.equal(slipOutcome(0, card(5)), "Refunded");
  assert.equal(slipOutcome(0, card(6)), "Refunded");
});
