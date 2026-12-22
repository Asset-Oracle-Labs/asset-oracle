import { test } from "node:test";
import assert from "node:assert/strict";
import { genesisCardModel, genesisKindOf, nextSpecial } from "../src/utils/genesisCard.ts";

const day = (iso: string) => iso.slice(0, 10);
const rule = (metric: string, genesisCard?: Record<string, unknown>, targetValue = 0) =>
  ({ sourceId: "assetclaw", metric, targetValue, query: genesisCard ? { genesisCard } : {} });

test("only the Genesis metrics get the blue card", () => {
  assert.equal(genesisKindOf(rule("nft_mints_7d")), "mints");
  assert.equal(genesisKindOf(rule("chain_pulse")), "pulse");
  assert.equal(genesisKindOf(rule("whale_trades_24h")), "whales");
  assert.equal(genesisKindOf(rule("nft_sales_7d")), "sales");
  assert.equal(genesisKindOf(rule("median_price_change_24h_pct")), null);
  assert.equal(genesisKindOf({ sourceId: "coingecko", metric: "chain_pulse" }), null);
});

test("the next special Claw after the minted count", () => {
  assert.equal(nextSpecial(0), "#001 Genesis");
  assert.equal(nextSpecial(28), "#030 Launch Day");
  assert.equal(nextSpecial(30), "#625 Final");
  assert.equal(nextSpecial(625), null);
});

test("mint card: minted bar and next special; without a snapshot, no made-up count", () => {
  const model = genesisCardModel(rule("nft_mints_7d", { kind: "mints", minted: 28, supply: 625 }, 5), day)!;
  assert.equal(model.left.strong, "28 / 625");
  assert.equal(model.right?.strong, "#030 Launch Day");
  assert.ok(model.bar && model.bar.fill > 4 && model.bar.fill < 5);
  const bare = genesisCardModel(rule("nft_mints_7d", undefined, 5), day)!;
  assert.equal(bare.bar, undefined);
  assert.equal(bare.left.strong, undefined);
});

test("Pulse card: score at listing against the target", () => {
  const model = genesisCardModel(rule("chain_pulse", { kind: "pulse", score: 25, label: "Quiet" }, 30), day)!;
  assert.deepEqual(model.left, { text: "Pulse at listing ", strong: "25", after: " · Quiet" });
  assert.deepEqual(model.bar, { fill: 25, marker: 30 });
  assert.equal(model.right?.strong, "30");
});

test("whale card: the last trade of $500 or more, or a plain line when there is none", () => {
  const model = genesisCardModel(rule("whale_trades_24h", { kind: "whales", lastUsd: 4806.45, lastSide: "buy", lastSymbol: "USDT", lastAt: "2026-12-08T14:28:00Z", count7d: 1 }), day)!;
  assert.equal(model.left.strong, "$4,806 USDT buy");
  assert.equal(model.boxDate, "2026-12-08");
  const none = genesisCardModel(rule("whale_trades_24h", { kind: "whales", lastUsd: null, count7d: 0 }), day)!;
  assert.equal(none.left.text, "No trade of $500 or more in the last 7 days");
  assert.equal(none.boxDate, undefined);
});

test("the older Genesis sales markets use the blue card, with the sales they need", () => {
  const daily = genesisCardModel({ sourceId: "assetclaw", metric: "nft_sales_24h", comparison: "ABOVE", targetValue: 0, query: {} }, (iso) => iso);
  assert.equal(genesisKindOf({ sourceId: "assetclaw", metric: "nft_sales_7d" }), "sales");
  assert.equal(daily?.kind, "sales");
  assert.equal(daily?.kicker, "GENESIS 625 SALES · DAILY");
  assert.equal(daily?.left.text, "625 Claws in the collection");
  assert.equal(daily?.right?.strong, "1 sale");
  const weekly = genesisCardModel({ sourceId: "assetclaw", metric: "nft_sales_7d", comparison: "ABOVE", targetValue: 5, query: {} }, (iso) => iso);
  assert.equal(weekly?.kicker, "GENESIS 625 SALES · WEEKLY");
  assert.equal(weekly?.right?.strong, "6 sales");
  const atLeast = genesisCardModel({ sourceId: "assetclaw", metric: "nft_sales_7d", comparison: "AT_LEAST", targetValue: 1, query: {} }, (iso) => iso);
  assert.equal(atLeast?.right?.strong, "1 sale");
  assert.equal(atLeast?.bar, undefined);
});

test("the daily Genesis mint market gets the Genesis card too (owner, 22 Dec 2026)", () => {
  assert.equal(genesisKindOf(rule("nft_mints_24h")), "mints");
  const daily = genesisCardModel(rule("nft_mints_24h", { minted: 40, supply: 625 }), (iso) => iso);
  assert.equal(daily?.kicker, "GENESIS 625 · DAILY");
  assert.equal(genesisCardModel(rule("nft_mints_7d", { minted: 40, supply: 625 }), (iso) => iso)?.kicker, "GENESIS 625 · WEEKLY");
  // SHALOM and WNT markets read from AssetClaw but are not Genesis markets.
  assert.equal(genesisKindOf(rule("median_price_change_24h_pct")), null);
});
