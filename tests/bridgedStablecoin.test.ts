import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE_STAKE_CAPS, bridgedUsdtNote, chainCapMessage, chainStakeCaps, isBridgedUsdtChain, stablecoinName } from "../src/utils/bridgedStablecoin.ts";
import { influenceRoom } from "../src/utils/marketInfluence.ts";

test("full audit N6: Base is labelled as bridged USDT and its stakes are capped; other chains aren't", () => {
  assert.equal(isBridgedUsdtChain(8453), true);
  assert.equal(isBridgedUsdtChain(56), false);
  assert.equal(isBridgedUsdtChain(42420), false);
  assert.deepEqual(chainStakeCaps(8453), { maxStakePerWallet: 50, maxPool: 500 });
  assert.equal(chainStakeCaps(56), null);
  assert.equal(stablecoinName("USDT", 8453), "Bridged Tether USD");
  assert.equal(stablecoinName("USDT", 56), "USDT stablecoin");
  assert.match(bridgedUsdtNote("USDT"), /Tether doesn't issue or redeem it on Base/);
  assert.match(bridgedUsdtNote("USDT"), /up to 50 USDT/);
  // Room left on a Base market: a wallet with 40 staked on a market holding 480 can add 10 more.
  assert.equal(influenceRoom(BASE_STAKE_CAPS, 40, 480), 10);
  assert.equal(influenceRoom(BASE_STAKE_CAPS, 10, 495), 5);
  assert.match(chainCapMessage(0, "USDT"), /full for now/);
  assert.match(chainCapMessage(12.5, "USDT"), /up to 12.5 USDT more/);
});
