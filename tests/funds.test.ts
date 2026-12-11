import test from "node:test";
import assert from "node:assert/strict";
import { insufficientFundsMessage, insufficientGasMessage, MIN_GAS_WEI } from "../src/utils/funds";

test("insufficient funds says what you have, what is needed and how to get more", () => {
  const text = insufficientFundsMessage({ need: "25.000000", have: "3.500000", symbol: "tUSDC" });
  assert.match(text, /^Insufficient funds: you have 3\.5 tUSDC, this needs 25 tUSDC\./);
  assert.match(insufficientGasMessage(), /Insufficient funds for gas/);
  assert.equal(MIN_GAS_WEI, 2_000_000_000_000_000n);
});
