import assert from "node:assert/strict";
import { test } from "node:test";
import { baseMainnet, bnbSmartChain } from "../src/config/mainnetChains.ts";

test("mainnet EVM chain definitions expose canonical IDs, native currencies and explorers", () => {
  assert.equal(bnbSmartChain.id, 56);
  assert.equal(bnbSmartChain.name, "BNB Smart Chain");
  assert.equal(bnbSmartChain.nativeCurrency.symbol, "BNB");
  assert.equal(bnbSmartChain.rpcUrls.default.http[0], "https://bsc-dataseed.binance.org");
  assert.equal(bnbSmartChain.blockExplorers.default.url, "https://bscscan.com");

  assert.equal(baseMainnet.id, 8453);
  assert.equal(baseMainnet.name, "Base");
  assert.equal(baseMainnet.nativeCurrency.symbol, "ETH");
  assert.equal(baseMainnet.rpcUrls.default.http[0], "https://mainnet.base.org");
  assert.equal(baseMainnet.blockExplorers.default.url, "https://basescan.org");
});
