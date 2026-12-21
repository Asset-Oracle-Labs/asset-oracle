import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkManager, isContractAnswer, managerCheckMessage, managerRetryDelayMs } from "../src/utils/managerCheck.ts";

const VERIFY = "0xf5a8498ff636b01afff8285777bffe400ffa3321";
const goodMarket = async () => ({ id: 1n, marketType: 0, evidenceHash: "0x00" });
const networkError = () => Object.assign(new Error("HTTP request failed. Status: 429"), { name: "HttpRequestError" });
const revert = () => Object.assign(new Error("execution reverted"), {
  name: "ContractFunctionExecutionError",
  cause: Object.assign(new Error("reverted"), { name: "ContractFunctionRevertedError" }),
});

test("a current V5/V6 manager is compatible and gives its Verify address", async () => {
  assert.deepEqual(await checkManager(async () => VERIFY, goodMarket), { result: "compatible", verifyAddress: VERIFY });
});

// The 21 Dec 2026 testnet bug: one failed read greyed out Stake for good ("Staking is temporarily unavailable").
test("a failed network read is unreachable (tried again), not a wrong contract", async () => {
  assert.equal((await checkManager(async () => { throw networkError(); }, goodMarket)).result, "unreachable");
  assert.equal((await checkManager(async () => VERIFY, async () => { throw networkError(); })).result, "unreachable");
});

test("a contract that answers wrongly is incompatible", async () => {
  assert.equal((await checkManager(async () => { throw revert(); }, goodMarket)).result, "incompatible");
  assert.equal((await checkManager(async () => "0x0000000000000000000000000000000000000000", goodMarket)).result, "incompatible");
  assert.equal((await checkManager(async () => VERIFY, async () => ({ id: 1n }))).result, "incompatible");
});

test("revert detection follows the error's causes", () => {
  assert.equal(isContractAnswer(revert()), true);
  assert.equal(isContractAnswer(networkError()), false);
  assert.equal(isContractAnswer(null), false);
});

test("retries back off to every 20 seconds", () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(managerRetryDelayMs), [3000, 6000, 12000, 20000, 20000]);
});

test("every manager state has its own message, never the catch-all", () => {
  for (const state of ["checking", "unreachable", "incompatible"] as const) {
    const text = managerCheckMessage(state, "Asset Chain Testnet");
    assert.ok(text.length > 0);
    assert.doesNotMatch(text, /temporarily unavailable/);
  }
});

test("the stake panel retries the manager check and names it before the catch-all", () => {
  const panel = readFileSync(new URL("../src/components/OnchainMarketActions.tsx", import.meta.url), "utf8");
  assert.match(panel, /managerRetry\]\);/);
  assert.match(panel, /: !managerCompatible\s*\?\s*managerCheckMessage\(managerCheck/);
  assert.match(panel, /balance\.data === undefined \|\| allowance\.data === undefined\s*\?\s*`Reading your/);
});
