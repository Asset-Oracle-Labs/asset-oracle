import assert from "node:assert/strict";
import { test } from "node:test";
import { votesNeeded, votesRuleText } from "../src/utils/validatorVotes.ts";

test("mainnet needs 2 matching votes on every market", () => {
  assert.equal(votesNeeded(1, false, "mainnet"), 2);
  assert.equal(votesNeeded(0, false, "mainnet"), 2);
  assert.equal(votesNeeded(1, true, "mainnet"), 2);
  assert.match(votesRuleText("mainnet"), /Every market and every dispute: 2 of 3/);
});

test("testnet keeps 1 vote for automated markets", () => {
  assert.equal(votesNeeded(1, false, "testnet"), 1);
  assert.equal(votesNeeded(0, false, "testnet"), 2);
  assert.equal(votesNeeded(1, true, "testnet"), 2);
});
