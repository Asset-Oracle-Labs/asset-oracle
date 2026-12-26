import assert from "node:assert/strict";
import { test } from "node:test";
import { estimatePayout, getStakeTotalWithFee, maxStakeForBalance } from "../src/utils/stakeFee.ts";

test("the 1% fee is exact for round amounts", () => {
  assert.equal(getStakeTotalWithFee(2_000_000n), 2_020_000n);
});

test("the fee rounds up like the contract, so the approval is never one unit short", () => {
  // 2.123457 USDC: 1% is 21234.57 units, charged as 21235.
  assert.equal(getStakeTotalWithFee(2_123_457n), 2_123_457n + 21_235n);
  assert.equal(getStakeTotalWithFee(1n), 2n);
});


test("payout preview matches the contract's split", () => {
  // Empty market: no one on the other side, so no profit and no fee. You get your stake back.
  assert.equal(estimatePayout(10_000_000n, 0n, 0n, 1_000n), 10_000_000n);
  // 10 on YES joining 30 YES / 70 NO: pool 110, fee 10% of the 70 profit = 7, YES pool 40 → 10 * 103 / 40 = 25.75.
  assert.equal(estimatePayout(10_000_000n, 30_000_000n, 100_000_000n, 1_000n), 25_750_000n);
});

test("Max leaves room for the rounded-up fee", () => {
  const stake = maxStakeForBalance(10_100_000n);
  assert.equal(stake, 10_000_000n);
  assert.ok(getStakeTotalWithFee(maxStakeForBalance(7_777_777n)) <= 7_777_777n);
});

test("the settlement fee is charged on the winners' profit only", () => {
  // 900 USDC joins YES against 1 USDC on NO: 10% of the 1 USDC profit, so the winner gets 900 + 0.9.
  assert.equal(estimatePayout(900_000_000n, 0n, 1_000_000n, 1_000n), 900_900_000n);
  // 90 v 10: stake back plus 9 of the 10 profit.
  assert.equal(estimatePayout(90_000_000n, 0n, 10_000_000n, 1_000n), 99_000_000n);
  // 50 v 50: stake back plus 45 of the 50 profit.
  assert.equal(estimatePayout(50_000_000n, 0n, 50_000_000n, 1_000n), 95_000_000n);
});

test("a first staker's live payout grows when others take the other side and shrinks when they join", async () => {
  const { winnerPayout } = await import("../src/utils/stakeFee.ts");
  const usd = (n: number) => BigInt(Math.round(n * 1_000_000));
  // $2 on YES, alone: $2 back.
  assert.equal(winnerPayout(usd(2), usd(2), usd(2), 1_000n), usd(2));
  // Someone stakes $10 on NO: $2 + 90% of $10 = $11.
  assert.equal(winnerPayout(usd(2), usd(2), usd(12), 1_000n), usd(11));
  // Someone else stakes $8 on YES: $2 + 90% x 20% x $10 = $3.80.
  assert.equal(winnerPayout(usd(2), usd(10), usd(20), 1_000n), usd(3.8));
});

test("Markets V7's 2% trading fee: the approval covers stake plus 2%, rounded up", async () => {
  const { MAINNET_TRADING_FEE_BPS } = await import("../src/utils/stakeFee.ts");
  // 2 USDT (18 decimals): 2% is 0.04 USDT.
  assert.equal(getStakeTotalWithFee(2n * 10n ** 18n, MAINNET_TRADING_FEE_BPS), 2_040_000_000_000_000_000n);
  // Rounds up like the contract: 1 unit at 2% is charged as 1.
  assert.equal(getStakeTotalWithFee(1n, 200n), 2n);
  assert.equal(getStakeTotalWithFee(2_123_457n, 200n), 2_123_457n + 42_470n);
});

test("Max leaves room for a 2% fee too", () => {
  assert.equal(maxStakeForBalance(10_200_000n, 200n), 10_000_000n);
  assert.ok(getStakeTotalWithFee(maxStakeForBalance(7_777_777n, 200n), 200n) <= 7_777_777n);
});

test("the trading fee comes from the contract, with the network's highest fee as the fallback", async () => {
  const { tradingFeeBpsOrFallback, tradingFeeLabel } = await import("../src/utils/stakeFee.ts");
  assert.equal(tradingFeeBpsOrFallback(200n, false), 200n);
  assert.equal(tradingFeeBpsOrFallback(100n, false), 100n);
  assert.equal(tradingFeeBpsOrFallback(undefined, false), 200n);
  assert.equal(tradingFeeBpsOrFallback(undefined, true), 100n);
  assert.equal(tradingFeeBpsOrFallback(0n, false), 200n);
  assert.equal(tradingFeeBpsOrFallback(50_000n, true), 100n);
  assert.equal(tradingFeeLabel(100n), "1%");
  assert.equal(tradingFeeLabel(200n), "2%");
  assert.equal(tradingFeeLabel(150n), "1.5%");
  assert.equal(tradingFeeLabel(125n), "1.25%");
});
