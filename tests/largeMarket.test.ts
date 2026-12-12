import { strict as assert } from "node:assert";
import { test } from "node:test";
import { isLargeMarket, LARGE_MARKET_POOL_TOKENS } from "../src/utils/largeMarket";

test("markets with a pool of 500 tokens or more are large (deep audit D4)", () => {
  assert.equal(LARGE_MARKET_POOL_TOKENS, 500);
  assert.equal(isLargeMarket(499n * 10n ** 18n, 18), false);
  assert.equal(isLargeMarket(500n * 10n ** 18n, 18), true);
  assert.equal(isLargeMarket(500n * 10n ** 6n, 6), true);
  assert.equal(isLargeMarket(1n, -1), true);
});
