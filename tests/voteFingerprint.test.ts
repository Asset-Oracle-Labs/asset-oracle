import { strict as assert } from "node:assert";
import { test } from "node:test";
import { keccak256, toBytes } from "viem";
import { sharedVoteFingerprint } from "../src/utils/voteFingerprint.ts";

const manager = "0x6647685320A72415a0dd101c6e80b28854c445f9";

test("every validator commits the same fingerprint for a market, whatever link they checked", () => {
  const a = sharedVoteFingerprint(42421, manager, 54n);
  const b = sharedVoteFingerprint(42421, manager.toLowerCase(), 54n);
  assert.equal(a, b);
  assert.equal(a, keccak256(toBytes(`asset-oracle-verify-vote:42421:${manager.toLowerCase()}:54`)));
  assert.notEqual(a, sharedVoteFingerprint(42421, manager, 55n));
  assert.notEqual(a, sharedVoteFingerprint(42420, manager, 54n));
});

test("the bot's prepared evidence is used when there is one", () => {
  const prepared = `0x${"AB".repeat(32)}`;
  assert.equal(sharedVoteFingerprint(42421, manager, 54n, prepared), prepared.toLowerCase());
  assert.equal(sharedVoteFingerprint(42421, manager, 54n, "0x1234"), sharedVoteFingerprint(42421, manager, 54n));
  assert.equal(sharedVoteFingerprint(42421, manager, 54n, null), sharedVoteFingerprint(42421, manager, 54n));
});
