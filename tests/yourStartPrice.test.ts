import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  aheadSoFar, candleAtUrl, parseStartPrices, priceAt, startPricesKey, trimStartPrices, withBetPrice, yourStartPrice,
} from "../src/utils/yourStartPrice.ts";

test("start prices are saved per chain, contract and wallet", () => {
  assert.equal(startPricesKey(42420, "0xABC", "0xDEF"), "ao-quick-start-prices:42420:0xabc:0xdef");
});

test("a bet's live price is kept, and a price from the chart never replaces it", () => {
  let saved = withBetPrice({}, 1_000_200, 77n, { amount: "10000000", price: 46_000, from: "live" });
  saved = withBetPrice(saved, 1_000_200, 77n, { amount: "10000000", price: 45_900, from: "chart" });
  assert.equal(saved["1000200"]!["77"]!.price, 46_000);
  const chartFirst = withBetPrice({}, 1_000_200, 77n, { amount: "1", price: 45_900, from: "chart" });
  assert.equal(withBetPrice(chartFirst, 1_000_200, 77n, { amount: "1", price: 46_000, from: "live" })["1000200"]!["77"]!.price, 46_000);
});

test("the start price of a round is the bets' prices weighted by amount", () => {
  let saved = withBetPrice({}, 600, 10n, { amount: "10", price: 100, from: "live" });
  saved = withBetPrice(saved, 600, 12n, { amount: "30", price: 200, from: "live" });
  assert.deepEqual(yourStartPrice(saved, 600, { "10": "10", "12": "30" }), { price: 175, missing: [] });
  assert.deepEqual(yourStartPrice(saved, 600, { "10": "10", "12": "30", "15": "5" })?.missing, ["15"]);
  assert.equal(yourStartPrice(saved, 900), null);
  assert.equal(yourStartPrice({}, 600, { "10": "10" }), null);
});

test("saved prices are read safely and kept small", () => {
  assert.deepEqual(parseStartPrices(null), {});
  assert.deepEqual(parseStartPrices("not json"), {});
  assert.deepEqual(parseStartPrices(JSON.stringify({ "600": { "10": { amount: "5", price: 1.5, from: "live" }, "x": {}, "11": { amount: "5", price: -1, from: "live" } }, "bad": {} })),
    { "600": { "10": { amount: "5", price: 1.5, from: "live" } } });
  const many = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i * 300), { "1": { amount: "1", price: 1, from: "live" as const } }]));
  assert.deepEqual(Object.keys(trimStartPrices(many, 3)).map(Number).sort((a, b) => b - a), [2700, 2400, 2100]);
});

test("the exchange's candle for the minute of a bet, from either exchange", () => {
  assert.equal(candleAtUrl("Coinbase", "btc", 1_700_000_045),
    "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=2023-11-14T22:14:00.000Z&end=2023-11-14T22:15:00.000Z");
  assert.equal(candleAtUrl("Binance", "gold", 1_700_000_045),
    "https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=1m&startTime=1700000040000&limit=1");
});

test("the price at a moment: the minute's open early in the minute, its close late in it", () => {
  const candles = [{ time: 600, open: 10, high: 12, low: 9, close: 11 }];
  assert.equal(priceAt(candles, 610), 10);
  assert.equal(priceAt(candles, 650), 11);
  assert.equal(priceAt(candles, 700), null);
});

test("winning or losing so far is judged from the round's price, not the player's own", () => {
  assert.equal(aheadSoFar(true, 100, 101), "ahead");
  assert.equal(aheadSoFar(false, 100, 101), "behind");
  assert.equal(aheadSoFar(false, 100, 99), "ahead");
  assert.equal(aheadSoFar(true, 100, 100.001), "level");
  assert.equal(aheadSoFar(true, 0, 100), null);
});
