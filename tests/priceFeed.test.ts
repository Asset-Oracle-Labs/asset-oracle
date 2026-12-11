import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  applyTick, binanceCandlesUrl, binanceCandlesUrlFor, binanceSocketUrl, CHART_MINUTES, coinbaseCandlesUrl, coinbaseCandlesUrlFor,
  coinbaseSubscribe, contractPrice, exchangeMarketFor, FEED_MARKETS, parseBinanceCandles, parseCoinbaseCandles, parseTick, priceMove,
} from "../src/utils/priceFeed.ts";

test("each coin reads its own market on each exchange", () => {
  assert.deepEqual(Object.keys(FEED_MARKETS), ["btc", "eth", "gold", "sol", "bnb"]);
  assert.match(coinbaseCandlesUrl("bnb"), /products\/BNB-USD\/candles\?granularity=60$/);
  assert.match(coinbaseCandlesUrl("gold"), /PAXG-USD/);
  assert.match(binanceCandlesUrl("sol"), /symbol=SOLUSDT&interval=1m&limit=60$/);
  assert.equal(binanceSocketUrl("eth"), "wss://data-stream.binance.vision/ws/ethusdt@kline_1m");
  assert.deepEqual(JSON.parse(coinbaseSubscribe("btc")), { type: "subscribe", product_ids: ["BTC-USD"], channels: ["ticker"] });
});

test("Coinbase candles (newest first) become oldest first, last hour only", () => {
  const rows = Array.from({ length: 90 }, (_, i) => [1_000_000 - i * 60, 9, 12, 10, 11, 5]); // [time, low, high, open, close, volume]
  const candles = parseCoinbaseCandles([...rows, "junk", [1, "x"]]);
  assert.equal(candles.length, CHART_MINUTES);
  assert.equal(candles[candles.length - 1]!.time, 1_000_000);
  assert.ok(candles[0]!.time < candles[1]!.time);
  assert.deepEqual(candles[0], { time: 1_000_000 - 59 * 60, low: 9, high: 12, open: 10, close: 11 });
  assert.deepEqual(parseCoinbaseCandles({ message: "NotFound" }), []);
});

test("Binance klines (milliseconds, strings) become candles", () => {
  const candles = parseBinanceCandles([[1_700_000_040_000, "10.5", "12", "9", "11.25", "3"], [1_700_000_000_000, "10", "11", "9.5", "10.5", "2"]]);
  assert.deepEqual(candles.map((c) => c.time), [1_700_000_000, 1_700_000_040]);
  assert.equal(candles[1]!.close, 11.25);
});

test("socket messages give a price and time; anything else is ignored", () => {
  assert.deepEqual(parseTick("Coinbase", { type: "ticker", price: "97250.12", time: "2026-12-11T13:00:05.120Z" }), { price: 97250.12, time: Date.parse("2026-12-11T13:00:05Z") / 1000 });
  assert.equal(parseTick("Coinbase", { type: "subscriptions" }), null);
  assert.deepEqual(parseTick("Binance", { E: 1_765_458_005_000, k: { c: "705.5" } }), { price: 705.5, time: 1_765_458_005 });
  assert.equal(parseTick("Binance", { result: null }), null);
  assert.equal(parseTick("Coinbase", "nope"), null);
});

test("a trade updates the current minute or starts a new one", () => {
  const start = [{ time: 600, open: 10, high: 11, low: 9, close: 10.5 }];
  const same = applyTick(start, 12, 659);
  assert.deepEqual(same, [{ time: 600, open: 10, high: 12, low: 9, close: 12 }]);
  const next = applyTick(same, 8, 661);
  assert.deepEqual(next[1], { time: 660, open: 12, high: 12, low: 8, close: 8 });
  assert.equal(applyTick(next, 50, 30), next, "a late trade from an older minute is ignored");
  assert.deepEqual(applyTick([], 5, 125), [{ time: 120, open: 5, high: 5, low: 5, close: 5 }]);
});

test("the move between two prices, for the stake cards", () => {
  assert.deepEqual(priceMove(97000, 97012.4), { text: "+$12.40 (+0.01%)", direction: "up" });
  assert.deepEqual(priceMove(700, 693), { text: "-$7.00 (-1.00%)", direction: "down" });
  assert.deepEqual(priceMove(700, 700.001), { text: "$0.00 (0.00%)", direction: "same" });
  assert.equal(priceMove(0, 700), null);
  assert.equal(contractPrice(9_725_012_000_000n), 97250.12);
});

test("Browse Markets coin cards read the same exchange markets as Quick Rounds", () => {
  const usd = "market_data.current_price.usd";
  assert.deepEqual(exchangeMarketFor("bitcoin", usd), FEED_MARKETS.btc);
  assert.deepEqual(exchangeMarketFor("ethereum", usd), FEED_MARKETS.eth);
  assert.deepEqual(exchangeMarketFor("solana", usd), FEED_MARKETS.sol);
  assert.deepEqual(exchangeMarketFor("binancecoin", usd), FEED_MARKETS.bnb);
  assert.deepEqual(exchangeMarketFor("pax-gold", usd), FEED_MARKETS.gold);
  assert.deepEqual(exchangeMarketFor("ripple", usd), { coinbase: "XRP-USD", binance: "XRPUSDT" });
  // Not traded on either exchange, or not a US dollar price: the card keeps the server's chart.
  assert.equal(exchangeMarketFor("tesla-xstock", usd), null);
  assert.equal(exchangeMarketFor("xend-finance", usd), null);
  assert.equal(exchangeMarketFor("tether", "market_data.total_volume.usd"), null);
  assert.equal(exchangeMarketFor("ethereum", "market_data.current_price.btc"), null);
  assert.equal(coinbaseCandlesUrlFor("XRP-USD"), "https://api.exchange.coinbase.com/products/XRP-USD/candles?granularity=60");
  assert.equal(binanceCandlesUrlFor("XRPUSDT"), `https://data-api.binance.vision/api/v3/klines?symbol=XRPUSDT&interval=1m&limit=${CHART_MINUTES}`);
});
