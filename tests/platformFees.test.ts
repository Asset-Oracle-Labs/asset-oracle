import { test } from "node:test";
import assert from "node:assert/strict";
import { amountText, reportMatchesSite, sortFeeLines, type PlatformFeeLine } from "../src/utils/platformFees.ts";

const line = (name: string, amount: string): PlatformFeeLine => ({
  key: name, name, rule: "", contract: "0xeEAd…4c37", goesToNow: "0x650f…3d77",
  allTime: amount === "0" ? [] : [{ symbol: "USDT", amount }], last30Days: [], count: 0, destinations: [],
});

test("amountText shows each token, and zero when nothing has come in", () => {
  assert.equal(amountText([{ symbol: "USDT", amount: "1234.5" }]), "1,234.5 USDT");
  assert.equal(amountText([{ symbol: "USDT", amount: "3" }, { symbol: "USDC", amount: "1" }]), "3 USDT + 1 USDC");
  assert.equal(amountText([], "USDT"), "0 USDT");
  assert.equal(amountText(undefined), "0");
});

test("sortFeeLines puts fees with money first and keeps the rest in order", () => {
  const sorted = sortFeeLines([line("a", "0"), line("b", "2"), line("c", "0"), line("d", "5")]);
  assert.deepEqual(sorted.map((l) => l.name), ["d", "b", "a", "c"]);
});

test("reportMatchesSite: testnet fees only on the testnet site, mainnet fees only on mainnet", () => {
  assert.equal(reportMatchesSite({ network: "testnet" }, true), true);
  assert.equal(reportMatchesSite({ network: "mainnet" }, true), false);
  assert.equal(reportMatchesSite({ network: "mainnet" }, false), true);
});
