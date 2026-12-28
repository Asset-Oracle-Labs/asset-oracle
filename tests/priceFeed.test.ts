import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  applyTick, binanceCandlesUrl, binanceCandlesUrlFor, binanceSocketUrl, CHART_MINUTES, coinbaseCandlesUrl, coinbaseCandlesUrlFor,
  CHART_SOURCES, coinbaseSubscribe, contractPrice, entryLabel, exchangeMarketFor, FEED_MARKETS, fillMinutes, parseBinanceCandles,
  parseCoinbaseCandles, parseTick, priceMove, roundEntries,
} from "../src/utils/priceFeed.ts";

test("each coin reads its own market on each exchange", () => {
  assert.deepEqual(Object.keys(FEED_MARKETS), ["btc", "eth", "gold", "sol", "bnb", "zec", "hype", "xrp", "pi"]);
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

test("a minute with no trades is filled in at the last price, so the hour keeps its shape (Gold, 19 Dec 2026)", () => {
  // Coinbase, newest first, with minutes 120 and 180 missing (no trades).
  const rows = [[240, 9, 12, 10, 11, 1], [60, 8, 10, 9, 9.5, 1], [0, 8, 9, 8.5, 8.75, 1]];
  const candles = parseCoinbaseCandles(rows);
  assert.deepEqual(candles.map((c) => c.time), [0, 60, 120, 180, 240]);
  assert.deepEqual(candles[2], { time: 120, open: 9.5, high: 9.5, low: 9.5, close: 9.5 });
  assert.deepEqual(candles[3], { time: 180, open: 9.5, high: 9.5, low: 9.5, close: 9.5 });
  assert.equal(candles[4]!.close, 11);
  // The chart shows the hour up to the newest minute, not the newest 60 rows.
  const sparse = Array.from({ length: 80 }, (_, i) => [1_000_020 - i * 120, 9, 12, 10, 11, 5]);
  const hour = parseCoinbaseCandles(sparse);
  assert.equal(hour.length, CHART_MINUTES);
  assert.equal(hour[hour.length - 1]!.time - hour[0]!.time, (CHART_MINUTES - 1) * 60);
  assert.deepEqual(fillMinutes([]), []);
});

test("a trade after quiet minutes fills them in flat", () => {
  const next = applyTick([{ time: 600, open: 10, high: 11, low: 9, close: 10.5 }], 12, 785);
  assert.deepEqual(next.map((c) => c.time), [600, 660, 720, 780]);
  assert.deepEqual(next[1], { time: 660, open: 10.5, high: 10.5, low: 10.5, close: 10.5 });
  assert.deepEqual(next[3], { time: 780, open: 10.5, high: 12, low: 10.5, close: 12 });
  const later = applyTick(next, 13, 780 + 3 * 3600);
  assert.equal(later.length, CHART_MINUTES);
  assert.equal(later[later.length - 1]!.time - later[0]!.time, (CHART_MINUTES - 1) * 60);
});

test("Gold's chart reads Binance first; the others read Coinbase first", () => {
  assert.deepEqual(CHART_SOURCES.gold, ["Binance", "Coinbase"]);
  for (const key of ["btc", "eth", "sol", "bnb"] as const) assert.deepEqual(CHART_SOURCES[key], ["Coinbase", "Binance"]);
});

test("each round's entry price comes from its recorded start price, with its predictors counted", () => {
  const bets = [
    { round: 900, account: "0xAA", up: true }, { round: 900, account: "0xaa", up: true }, // the same wallet adding to its stake
    { round: 900, account: "0xBB", up: false }, { round: 600, account: "0xCC", up: true },
    { round: 1200, account: "0xDD", up: false }, // betting still open: no start price yet
  ];
  const entries = roundEntries(bets, new Map([[600, 3633.24], [900, 3634.5]]), "0xbb");
  assert.deepEqual(entries, [
    { round: 600, price: 3633.24, up: 1, down: 0, mine: false },
    { round: 900, price: 3634.5, up: 1, down: 1, mine: true },
  ]);
  assert.equal(entryLabel(entries[1]!, "04:05"), "Entry 04:05 · 1 UP · 1 DOWN · you");
  assert.equal(entryLabel(entries[0]!, "04:00"), "Entry 04:00 · 1 UP");
});

test("the chart reads the result price from Asset Oracle's server for every coin", async () => {
  const { settleCandlesUrl } = await import("../src/utils/priceFeed.ts");
  assert.equal(settleCandlesUrl("https://api.example.org/", "btc"), "https://api.example.org/api/quick-rounds/candles/settle?asset=BTC&step=60");
  assert.equal(settleCandlesUrl("https://api.example.org", "gold", 300), "https://api.example.org/api/quick-rounds/candles/settle?asset=GOLD&step=300");
});

test("a settled round's candle closes on the price the contract recorded", async () => {
  const { withRecordedCloses } = await import("../src/utils/priceFeed.ts");
  const B = 1_800_000_000; // a 5-minute boundary
  const candles = [
    { time: B - 120, open: 100, high: 101, low: 99, close: 100.5 },
    { time: B - 60, open: 100.5, high: 101, low: 100, close: 100.6 }, // ends at the boundary
    { time: B, open: 100.6, high: 100.8, low: 100.4, close: 100.7 },
  ];
  const out = withRecordedCloses(candles, 60, new Map([[B, 101.4]]));
  assert.deepEqual(out[1], { time: B - 60, open: 100.5, high: 101.4, low: 100, close: 101.4 });
  assert.equal(out[0], candles[0]);
  assert.equal(out[2], candles[2]);
  // Nothing recorded, or the same price: the same list back.
  assert.equal(withRecordedCloses(candles, 60, new Map()), candles);
  assert.equal(withRecordedCloses(candles, 60, new Map([[B, 100.6]])), candles);
  // Five-minute candles: the candle that opens at the round's start closes at its end.
  assert.equal(withRecordedCloses([{ time: B - 300, open: 1, high: 2, low: 1, close: 1.5 }], 300, new Map([[B, 1.7]]))[0]!.close, 1.7);
});
