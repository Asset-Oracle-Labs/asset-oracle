import { strict as assert } from "node:assert";
import { test } from "node:test";
import { quickRoundsAssets } from "../src/config/quickRoundsAssets.ts";

const A = (n: number) => `0x${String(n).repeat(40).slice(0, 40)}`;

test("only assets with an address show, Bitcoin first", () => {
  assert.deepEqual(quickRoundsAssets({}, true, null), []);
  const list = quickRoundsAssets({ VITE_TESTNET_QUICK_ROUNDS_SOL_ADDRESS: A(3), VITE_TESTNET_QUICK_ROUNDS_ETH_ADDRESS: "nope", VITE_TESTNET_QUICK_ROUNDS_SOL_START_BLOCK: "123" }, true, A(1));
  assert.deepEqual(list.map((asset) => asset.key), ["btc", "sol"]);
  assert.equal(list[1]!.startBlock, 123n);
});

test("mainnet reads the mainnet settings", () => {
  const list = quickRoundsAssets({ VITE_QUICK_ROUNDS_GOLD_ADDRESS: A(2), VITE_TESTNET_QUICK_ROUNDS_ETH_ADDRESS: A(4) }, false, null);
  assert.deepEqual(list.map((asset) => asset.key), ["gold"]);
  assert.match(list[0]!.priceNote, /PAX Gold/);
  assert.match(list[0]!.priceNote, /middle price of Coinbase, Binance and Kraken/);
  assert.match(quickRoundsAssets({}, true, A(1))[0]!.priceNote, /Binance if Coinbase is down/);
});

test("BNB shows once its address is set, after the other assets", () => {
  const list = quickRoundsAssets({ VITE_TESTNET_QUICK_ROUNDS_BNB_ADDRESS: A(5), VITE_TESTNET_QUICK_ROUNDS_SOL_ADDRESS: A(3) }, true, A(1));
  assert.deepEqual(list.map((asset) => asset.key), ["btc", "sol", "bnb"]);
  assert.match(list[2]!.priceNote, /BNB\/USD/);
  assert.deepEqual(quickRoundsAssets({ VITE_QUICK_ROUNDS_BNB_ADDRESS: A(6) }, false, null).map((asset) => asset.key), ["bnb"]);
});
