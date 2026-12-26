import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cardWeight, pickProblem, slipMasks, togglePick, type CardPick } from "../src/utils/matchCardSlip.ts";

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
