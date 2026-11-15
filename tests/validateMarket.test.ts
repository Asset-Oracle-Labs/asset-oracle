import { test } from "node:test";
import assert from "node:assert/strict";
import { validateMarket } from "../src/markets/validateMarket.ts";
import type { MarketRecord } from "../src/markets/marketTypes.ts";

const DAY = 24 * 60 * 60 * 1000;

function validMarket(overrides: Partial<MarketRecord> = {}): MarketRecord {
  const closesAt = new Date(Date.now() + 7 * DAY).toISOString();
  const resolvesAt = new Date(Date.now() + 8 * DAY).toISOString();
  return {
    id: "btc-above-100k",
    question: "Will BTC close above $100,000?",
    description: "Resolves YES if CoinGecko reports BTC above $100,000.",
    category: "Crypto",
    outcomes: ["YES", "NO"],
    status: "DRAFT",
    createdAt: new Date().toISOString(),
    closesAt,
    resolvesAt,
    createdBy: "0x3d3724d20d9d5db5a40819869057b37465a0c67d",
    resolutionRule: {
      sourceId: "coingecko",
      metric: "bitcoin.usd",
      comparison: "ABOVE",
      targetValue: 100_000,
      currency: "USD",
      observationTime: resolvesAt,
      description: "BTC/USD price from CoinGecko at the observation time.",
    },
    ...overrides,
  };
}

test("accepts a complete, well-formed market", () => {
  assert.deepEqual(validateMarket(validMarket()), { valid: true, errors: [] });
});

test("rejects a closing time in the past", () => {
  const result = validateMarket(validMarket({ closesAt: new Date(Date.now() - DAY).toISOString() }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("The market closing time must be in the future."));
});

test("rejects a resolution time before the closing time", () => {
  const market = validMarket();
  const result = validateMarket({ ...market, resolvesAt: new Date(Date.parse(market.closesAt) - DAY).toISOString() });
  assert.ok(result.errors.includes("The resolution time cannot be before the closing time."));
});

test("rejects outcomes other than exactly YES and NO", () => {
  const result = validateMarket(validMarket({ outcomes: ["YES", "YES"] as unknown as MarketRecord["outcomes"] }));
  assert.ok(result.errors.includes("A market must have exactly YES and NO outcomes."));
});

test("rejects an unregistered resolution source", () => {
  const market = validMarket();
  const result = validateMarket({ ...market, resolutionRule: { ...market.resolutionRule, sourceId: "made-up" } });
  assert.ok(result.errors.includes("The selected resolution data source is not registered."));
});

test("rejects a non-numeric target value", () => {
  const market = validMarket();
  const result = validateMarket({ ...market, resolutionRule: { ...market.resolutionRule, targetValue: Number.NaN } });
  assert.ok(result.errors.includes("A valid numeric resolution target is required."));
});

test("reports every missing required text field", () => {
  const result = validateMarket(validMarket({ id: " ", question: "", description: "", createdBy: "" }));
  assert.equal(result.valid, false);
  for (const message of [
    "A market ID is required.",
    "A market question is required.",
    "A market description is required.",
    "A market creator is required.",
  ]) {
    assert.ok(result.errors.includes(message), message);
  }
});
