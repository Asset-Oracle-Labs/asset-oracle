import assert from "node:assert/strict";
import { test } from "node:test";
import { getStakeTotalWithFee } from "../src/utils/stakeFee.ts";

test("the 1% fee is exact for round amounts", () => {
  assert.equal(getStakeTotalWithFee(2_000_000n), 2_020_000n);
});

test("the fee rounds up like the contract, so the approval is never one unit short", () => {
  // 2.123457 USDC: 1% is 21234.57 units, charged as 21235.
  assert.equal(getStakeTotalWithFee(2_123_457n), 2_123_457n + 21_235n);
  assert.equal(getStakeTotalWithFee(1n), 2n);
});
