import assert from "node:assert/strict";
import { test } from "node:test";
import { influenceRoom, readMarketInfluence } from "../src/utils/marketInfluence.ts";

test("a well-formed influence label from the server is kept (deep audit D1)", () => {
  assert.deepEqual(readMarketInfluence({ kind: "deposits", note: "A player could move this.", maxStakePerWallet: 25, maxPool: 250 }),
    { kind: "deposits", note: "A player could move this.", maxStakePerWallet: 25, maxPool: 250 });
});

test("a missing or malformed label is ignored", () => {
  assert.equal(readMarketInfluence(null), null);
  assert.equal(readMarketInfluence(undefined), null);
  assert.equal(readMarketInfluence({ kind: "other", note: "x", maxStakePerWallet: 25, maxPool: 250 }), null);
  assert.equal(readMarketInfluence({ kind: "deposits", note: "x", maxStakePerWallet: 0, maxPool: 250 }), null);
  assert.equal(readMarketInfluence({ kind: "deposits", maxStakePerWallet: 25, maxPool: 250 }), null);
});

test("room left is the smaller of the wallet's and the market's", () => {
  const caps = { maxStakePerWallet: 25, maxPool: 250 };
  assert.equal(influenceRoom(caps, 0, 0), 25);
  assert.equal(influenceRoom(caps, 20, 100), 5);
  assert.equal(influenceRoom(caps, 0, 240), 10);
  assert.equal(influenceRoom(caps, 30, 0), 0);
  assert.equal(influenceRoom(caps, 0, 300), 0);
});
