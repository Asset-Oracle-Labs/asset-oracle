import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  alertsOn, freshResults, highLow, lastBetKey, liveNet, parseLastBet, parseSeen, poolSplit, quickTotals, roundOutcome,
  settledNet, signedAmount, whoIsWinning, resultTally, walletsPerSide, pastRounds,
} from "../src/utils/quickRoundsPlay.ts";
import { applyTick, binanceCandlesUrlFor, coinbaseCandlesUrlFor, fillMinutes, parseBinanceCandles } from "../src/utils/priceFeed.ts";

const U = 1_000_000n; // one token with 6 decimals

test("UP and DOWN split: whole percents adding to 100, none when nothing is staked", () => {
  assert.deepEqual(poolSplit(61n * U, 39n * U), { up: 61, down: 39 });
  assert.deepEqual(poolSplit(1n * U, 2n * U), { up: 33, down: 67 });
  assert.deepEqual(poolSplit(5n * U, 0n), { up: 100, down: 0 });
  assert.equal(poolSplit(0n, 0n), null);
});

test("live winnings follow the contract: share of the losing side less 10% fee, full stake lost when behind", () => {
  // 10 on UP, UP pool 20, DOWN pool 30: profit 15, fee 1.5, net +13.5.
  assert.equal(liveNet(10n * U, true, 20n * U, 30n * U, 1000n, "ahead"), 13_500_000n);
  assert.equal(liveNet(10n * U, true, 20n * U, 30n * U, 1000n, "behind"), -10n * U);
  assert.equal(liveNet(10n * U, true, 20n * U, 30n * U, 1000n, "level"), 0n);
  assert.equal(liveNet(10n * U, true, 20n * U, 0n, 1000n, "ahead"), 0n, "nobody on the other side: refund");
  assert.equal(liveNet(10n * U, true, 20n * U, 30n * U, 1000n, null), null);
});

test("finished bets: won, lost, refunded, still running", () => {
  assert.equal(settledNet(4, 10n * U, true, 20n * U, 30n * U, 1000n), 13_500_000n);
  assert.equal(settledNet(5, 10n * U, true, 20n * U, 30n * U, 1000n), -10n * U);
  assert.equal(settledNet(5, 30n * U, false, 20n * U, 30n * U, 1000n), 18n * U);
  assert.equal(settledNet(6, 10n * U, true, 20n * U, 30n * U, 1000n), 0n);
  assert.equal(settledNet(2, 10n * U, true, 20n * U, 30n * U, 1000n), null);
});

test("signed amounts", () => {
  assert.equal(signedAmount(8_204_000n, 6), "+8.20");
  assert.equal(signedAmount(-10n * U, 6), "-10.00");
  assert.equal(signedAmount(0n, 6), "0.00");
  assert.equal(signedAmount(1n, 6), "0.00");
});

test("totals: played, won, lost, refunded, net and win rate, today only when asked", () => {
  const rounds = [{ round: 100, net: 5n }, { round: 400, net: -10n }, { round: 700, net: 0n }, { round: 1000, net: 8n }];
  assert.deepEqual(quickTotals(rounds), { played: 4, won: 2, lost: 1, refunded: 1, net: 3n, winRate: 67 });
  assert.deepEqual(quickTotals(rounds, 600), { played: 2, won: 1, lost: 0, refunded: 1, net: 8n, winRate: 100 });
  assert.equal(quickTotals([]).winRate, null);
});

test("how a round ended for the coin", () => {
  assert.equal(roundOutcome(100n, 3, 110n, 3), "up");
  assert.equal(roundOutcome(100n, 3, 90n, 3), "down");
  assert.equal(roundOutcome(100n, 3, 100n, 3), "same");
  assert.equal(roundOutcome(100n, 1, 110n, 2), "same", "different sources are refunded");
  assert.equal(roundOutcome(100n, 3, 0n, 0), null);
});

test("highest and lowest price on the chart", () => {
  const candles = [
    { time: 60, open: 10, high: 12, low: 9, close: 11 },
    { time: 120, open: 11, high: 15, low: 10, close: 14 },
    { time: 180, open: 14, high: 14, low: 7, close: 8 },
  ];
  assert.deepEqual(highLow(candles), { high: 15, highTime: 120, low: 7, lowTime: 180 });
  assert.equal(highLow(candles.slice(0, 1)), null);
});

test("last bet for Same again: only a stake from 1 to 100 with a side", () => {
  assert.deepEqual(parseLastBet(JSON.stringify({ up: true, amount: "10" })), { up: true, amount: "10" });
  assert.deepEqual(parseLastBet(JSON.stringify({ up: false, amount: "2.5" })), { up: false, amount: "2.5" });
  assert.equal(parseLastBet(JSON.stringify({ up: true, amount: "500" })), null);
  assert.equal(parseLastBet(JSON.stringify({ up: "yes", amount: "10" })), null);
  assert.equal(parseLastBet("not json"), null);
  assert.equal(lastBetKey(42420, "0xABC", "0xDEF"), "ao-quick-last-bet:42420:0xabc:0xdef");
});

test("result pop-ups: only rounds not shown before that ended in the last half hour, newest first", () => {
  const now = 10_000;
  assert.deepEqual(freshResults([9_000, 9_300, 5_000], [9_000], now), [9_300]);
  assert.deepEqual(freshResults([9_000, 9_300], [], now), [9_300, 9_000]);
  assert.deepEqual(parseSeen("[1,2,\"x\"]"), [1, 2]);
  assert.deepEqual(parseSeen("oops"), []);
});

test("alerts are on unless turned off", () => {
  assert.equal(alertsOn(null), true);
  assert.equal(alertsOn("on"), true);
  assert.equal(alertsOn("off"), false);
});

test("5-minute candles: addresses, gaps filled every 5 minutes, live ticks build 5-minute candles", () => {
  assert.equal(coinbaseCandlesUrlFor("BTC-USD", 300), "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=300");
  assert.match(binanceCandlesUrlFor("BTCUSDT", 300), /interval=5m&limit=60$/);
  const filled = fillMinutes([{ time: 0, open: 1, high: 1, low: 1, close: 1 }, { time: 900, open: 2, high: 2, low: 2, close: 2 }], 300);
  assert.deepEqual(filled.map((c) => c.time), [0, 300, 600, 900]);
  const parsed = parseBinanceCandles([[0, "1", "2", "0.5", "1.5", "0"], [600_000, "1.5", "3", "1", "2", "0"]], 300);
  assert.deepEqual(parsed.map((c) => c.time), [0, 300, 600]);
  const next = applyTick([{ time: 600, open: 10, high: 11, low: 9, close: 10 }], 12, 899, 300);
  assert.equal(next.length, 1, "a trade within the same 5 minutes updates that candle");
  assert.equal(next[0]!.close, 12);
  const later = applyTick(next, 13, 900, 300);
  assert.deepEqual(later.map((c) => c.time), [600, 900]);
});

test("last-10 strip from the chart's exchange candles when a round has no recorded prices", async () => {
  const { exchangeOutcome } = await import("../src/utils/quickRoundsPlay.ts");
  // 1-minute candles: the price at 600 is the close of the 540 candle; at 900, of the 840 candle.
  const candles = [540, 600, 660, 720, 780, 840].map((time, i) => ({ time, open: 10, high: 12, low: 9, close: [10, 11, 11, 12, 12, 13][i]! }));
  assert.equal(exchangeOutcome(candles, 60, 600), "up");
  assert.equal(exchangeOutcome(candles.map((c) => ({ ...c, close: 10 })), 60, 600), "same");
  assert.equal(exchangeOutcome(candles, 60, 900), null, "the chart doesn't reach the round's end");
  // 5-minute candles: the 300 candle closes at 600, the 600 candle at 900.
  assert.equal(exchangeOutcome([{ time: 300, open: 5, high: 5, low: 5, close: 5 }, { time: 600, open: 5, high: 5, low: 4, close: 4 }], 300, 600), "down");
});

test("why a round was refunded, in the contract's order", async () => {
  const { refundReason } = await import("../src/utils/quickRoundsPlay.ts");
  const view = { upPool: 5n, downPool: 5n, startPrice: 100n, startSource: 3, endPrice: 100n, endSource: 3 };
  assert.equal(refundReason({ ...view, downPool: 0n, startPrice: 0n }), "nobody bet the other way");
  assert.equal(refundReason({ ...view, startPrice: 0n }), "the round's start price wasn't recorded in time");
  assert.equal(refundReason({ ...view, endPrice: 0n }), "the round's close price wasn't recorded in time");
  assert.equal(refundReason({ ...view, endSource: 1 }), "the start and close prices came from different sources");
  assert.equal(refundReason(view), "the price ended where it started");
});

test("who is winning: the side the price is on against the price to beat, and by how much", () => {
  assert.deepEqual(whoIsWinning(100, 100.5), { side: "up", by: 0.5 });
  assert.deepEqual(whoIsWinning(100, 99), { side: "down", by: 1 });
  assert.deepEqual(whoIsWinning(100, 100), { side: "level", by: 0 });
  assert.equal(whoIsWinning(0, 100), null);
  assert.equal(whoIsWinning(100, null), null);
});

test("result count: UP, DOWN and same-price rounds", () => {
  assert.deepEqual(resultTally(["up", "down", "up", "same"]), { up: 2, down: 1, same: 1 });
  assert.deepEqual(resultTally([]), { up: 0, down: 0, same: 0 });
});

test("wallets per side: each wallet once, only in the asked round", () => {
  const bets = [
    { round: 600, account: "0xA", up: true }, { round: 600, account: "0xa", up: true },
    { round: 600, account: "0xB", up: false }, { round: 900, account: "0xC", up: true },
  ];
  assert.deepEqual(walletsPerSide(bets, 600), { up: 1, down: 1 });
  assert.deepEqual(walletsPerSide(bets, 300), { up: 0, down: 0 });
});

test("past rounds: finished rounds before the live one, newest first, by page", () => {
  // Betting round locks at 3000, the live round at 2700, so the newest finished round locked at 2400.
  assert.deepEqual(pastRounds(3000, 300, 3), [2400, 2100, 1800]);
  assert.deepEqual(pastRounds(3000, 300, 3, 1), [1500, 1200, 900]);
});
