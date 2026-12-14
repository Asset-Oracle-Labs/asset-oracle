import { test } from "node:test";
import assert from "node:assert/strict";
import { isAssetClawMarket, isAssetClawNftMarket, oneOpenAssetClaw } from "../src/utils/assetClawTurn.ts";

const market = (id: string, sourceId: string, closesAt: string, metric = "median_price_change_24h_pct") =>
  ({ id, closesAt, resolutionRule: { sourceId, metric } });

test("every open SHALOM and WNT market shows; of each Genesis kind only the soonest-closing open market is shown", () => {
  const list = [
    market("btc", "coingecko", "2026-12-15T05:00:00Z", "price"),
    market("nft-week", "assetclaw", "2026-12-21T06:30:00Z", "nft_sales_7d"),
    market("shalom-price", "AssetClaw", "2026-12-15T06:30:00Z"),
    market("shalom-volume", "assetclaw", "2026-12-15T06:30:00Z", "volume_change_24h_pct"),
    market("nft-day", "assetclaw", "2026-12-15T06:30:00Z", "nft_sales_24h"),
    market("nft-old-week", "assetclaw", "2026-12-20T07:00:00Z", "nft_sales_7d"),
    market("old-nft", "assetclaw", "2026-12-10T06:00:00Z", "nft_sales_24h"),
  ];
  const open = (item: { closesAt: string }) => Date.parse(item.closesAt) > Date.parse("2026-12-14T21:00:00Z");
  assert.deepEqual(oneOpenAssetClaw(list, open).map((item) => item.id), ["btc", "shalom-price", "shalom-volume", "nft-day", "nft-old-week", "old-nft"]);
});

test("the three Genesis markets show side by side, one of each kind", () => {
  const list = [
    market("mints-week", "assetclaw", "2026-12-21T22:00:00Z", "nft_mints_7d"),
    market("pulse-day", "assetclaw", "2026-12-15T22:00:00Z", "chain_pulse"),
    market("pulse-later", "assetclaw", "2026-12-16T22:00:00Z", "chain_pulse"),
    market("whales-day", "assetclaw", "2026-12-15T22:05:00Z", "whale_trades_24h"),
    market("shalom", "assetclaw", "2026-12-15T06:30:00Z"),
  ];
  assert.deepEqual(oneOpenAssetClaw(list, () => true).map((item) => item.id), ["mints-week", "pulse-day", "whales-day", "shalom"]);
  assert.equal(isAssetClawNftMarket(market("p", "assetclaw", "", "chain_pulse")), true);
  assert.equal(isAssetClawNftMarket(market("w", "assetclaw", "", "whale_trades_24h")), true);
});

test("with no open AssetClaw NFT market nothing is hidden", () => {
  const list = [market("btc", "coingecko", "2026-12-12T05:00:00Z"), market("shalom", "assetclaw", "2026-12-16T06:00:00Z")];
  assert.deepEqual(oneOpenAssetClaw(list, () => true).map((item) => item.id), ["btc", "shalom"]);
  assert.equal(isAssetClawMarket(market("x", " assetclaw ", "")), true);
  assert.equal(isAssetClawMarket({ id: "y" }), false);
  assert.equal(isAssetClawNftMarket(market("n", "assetclaw", "", "NFT_sales_24h")), true);
  assert.equal(isAssetClawNftMarket(market("s", "assetclaw", "")), false);
});
