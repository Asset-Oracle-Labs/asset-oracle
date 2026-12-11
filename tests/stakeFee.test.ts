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
  // Empty market: you get your stake back minus the 10% settlement fee.
  assert.equal(estimatePayout(10_000_000n, 0n, 0n, 1_000n), 9_000_000n);
  // 10 on YES joining 30 YES / 70 NO: pool 110, fee 11, YES pool 40 → 10 * 99 / 40 = 24.75.
  assert.equal(estimatePayout(10_000_000n, 30_000_000n, 100_000_000n, 1_000n), 24_750_000n);
});

test("Max leaves room for the rounded-up fee", () => {
  const stake = maxStakeForBalance(10_100_000n);
  assert.equal(stake, 10_000_000n);
  assert.ok(getStakeTotalWithFee(maxStakeForBalance(7_777_777n)) <= 7_777_777n);
});

test("Markets V5: the settlement fee is charged on the winners' profit only", () => {
  // 900 USDC joins YES against 1 USDC on NO. The live V3 testnet takes 10% of the whole pool (90.1), leaving 810.9.
  assert.equal(estimatePayout(900_000_000n, 0n, 1_000_000n, 1_000n), 810_900_000n);
  // V5 takes 10% of the 1 USDC profit: the winner gets 900 + 0.9.
  assert.equal(estimatePayout(900_000_000n, 0n, 1_000_000n, 1_000n, true), 900_900_000n);
  // 90 v 10: stake back plus 9 of the 10 profit.
  assert.equal(estimatePayout(90_000_000n, 0n, 10_000_000n, 1_000n, true), 99_000_000n);
  // 50 v 50: 95 on profit, against 90 on the whole pool.
  assert.equal(estimatePayout(50_000_000n, 0n, 50_000_000n, 1_000n, true), 95_000_000n);
  assert.equal(estimatePayout(50_000_000n, 0n, 50_000_000n, 1_000n), 90_000_000n);
});

test("a first staker's live payout grows when others take the other side and shrinks when they join", async () => {
  const { winnerPayout } = await import("../src/utils/stakeFee.ts");
  const usd = (n: number) => BigInt(Math.round(n * 1_000_000));
  // $2 on YES, alone: $2 back.
  assert.equal(winnerPayout(usd(2), usd(2), usd(2), 1_000n, true), usd(2));
  // Someone stakes $10 on NO: $2 + 90% of $10 = $11.
  assert.equal(winnerPayout(usd(2), usd(2), usd(12), 1_000n, true), usd(11));
  // Someone else stakes $8 on YES: $2 + 90% x 20% x $10 = $3.80.
  assert.equal(winnerPayout(usd(2), usd(10), usd(20), 1_000n, true), usd(3.8));
});
