import { test } from "node:test";
import assert from "node:assert/strict";
import { assetChainCardModel, assetChainKindOf, shortDay } from "../src/utils/assetChainCard.ts";

const rule = (metric: string, targetValue?: number, startDate = "2026-12-27") =>
  ({ sourceId: "assetchain-network", metric, targetValue, query: { startDate, endDate: startDate } });

test("only the Asset Chain network markets get the blue Asset Chain card", () => {
  assert.equal(assetChainKindOf(rule("transactions")), "transactions");
  assert.equal(assetChainKindOf(rule("dex_volume_usd")), "dex");
  assert.equal(assetChainKindOf(rule("tvl_usd")), "tvl");
  assert.equal(assetChainKindOf(rule("wallets")), null);
  assert.equal(assetChainKindOf({ sourceId: "assetclaw", metric: "chain_pulse" }), null);
  assert.equal(assetChainKindOf(null), null);
});

test("the card shows the market's day and its line, worked out by the server", () => {
  assert.deepEqual(assetChainCardModel(rule("transactions", 4050)), {
    kind: "transactions", kicker: "TRANSACTIONS · DAILY", day: "Sun 27 Dec", lineLabel: "Line · 7-day average", line: "4,050", source: "Asset Chain explorer",
  });
  const dex = assetChainCardModel(rule("dex_volume_usd", 140))!;
  assert.equal(dex.line, "$140");
  assert.equal(dex.source, "DefiLlama");
  const tvl = assetChainCardModel(rule("tvl_usd", 79800))!;
  assert.equal(tvl.line, "$79,800");
  assert.equal(tvl.kicker, "VALUE LOCKED · DAILY");
  // No line or day stored: nothing made up.
  const bare = assetChainCardModel({ sourceId: "assetchain-network", metric: "transactions" })!;
  assert.equal(bare.line, null);
  assert.equal(bare.day, null);
});

test("shortDay writes a UTC day the way questions do", () => {
  assert.equal(shortDay("2027-01-02"), "Sat 2 Jan");
  assert.equal(shortDay("27 Dec"), null);
});
