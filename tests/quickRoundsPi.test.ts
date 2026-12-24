import { strict as assert } from "node:assert";
import test from "node:test";
import { quickRoundsAssets } from "../src/config/quickRoundsAssets.ts";
import { chartSourcesFor, parseBinanceCandles, quickCandlesUrl } from "../src/utils/priceFeed.ts";
import { candleAtUrl } from "../src/utils/yourStartPrice.ts";

// Owner, 24 Dec 2026: Pi Network Quick Rounds on testnet. Coinbase and Binance don't list Pi.
const address = "0x" + "2".repeat(40);

test("Pi shows only once its testnet address is set, after the other coins", () => {
  assert.deepEqual(quickRoundsAssets({}, true, null).map((item) => item.key), []);
  const list = quickRoundsAssets({ VITE_TESTNET_QUICK_ROUNDS_XRP_ADDRESS: address, VITE_TESTNET_QUICK_ROUNDS_PI_ADDRESS: address }, true, null);
  assert.deepEqual(list.map((item) => item.key), ["xrp", "pi"]);
  assert.equal(list[1]!.label, "Pi");
  assert.match(list[1]!.priceNote, /Kraken.*OKX.*Bitget/);
  assert.deepEqual(quickRoundsAssets({ VITE_TESTNET_QUICK_ROUNDS_PI_ADDRESS: address }, false, null), []);
});

test("Pi's chart comes from Asset Oracle's server, in Binance's kline shape", () => {
  assert.deepEqual(chartSourcesFor("pi"), ["OKX"]);
  assert.deepEqual(chartSourcesFor("btc"), ["Coinbase", "Binance"]);
  assert.equal(quickCandlesUrl("https://api.example.org/", "pi", 300), "https://api.example.org/api/quick-rounds/candles?asset=PI&step=300");
  assert.equal(candleAtUrl("OKX", "pi", 1_800_000_030, "https://api.example.org"), "https://api.example.org/api/quick-rounds/candles?asset=PI&at=1800000000");
  const candles = parseBinanceCandles([[1_800_000_000_000, "0.2", "0.21", "0.19", "0.205"]]);
  assert.equal(candles[0]!.close, 0.205);
});

test("cheap coins like Pi show enough decimals to see a move", async () => {
  const { dollars, priceDecimals, priceMove } = await import("../src/utils/priceFeed.ts");
  assert.equal(priceDecimals(87_000), 2);
  assert.equal(priceDecimals(0.0555), 5);
  assert.equal(dollars(0.05551), "$0.05551");
  assert.equal(dollars(84123.456), "$84,123.46");
  assert.equal(dollars(0.53, 84_000), "$0.53");
  assert.deepEqual(priceMove(0.05551, 0.05572), { text: "+$0.00021 (+0.38%)", direction: "up" });
  assert.equal(priceMove(100, 100.004)?.direction, "same");
});
