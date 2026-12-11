import { test } from "node:test";
import assert from "node:assert/strict";
import { isAssetClawMarket, oneOpenAssetClaw } from "../src/utils/assetClawTurn.ts";

const market = (id: string, sourceId: string, closesAt: string) => ({ id, closesAt, resolutionRule: { sourceId } });

test("only the open AssetClaw market that closes soonest is shown", () => {
  const list = [
    market("btc", "coingecko", "2026-12-12T05:00:00Z"),
    market("nft-a", "assetclaw", "2026-12-12T14:15:00Z"),
    market("shalom", "AssetClaw", "2026-12-12T05:30:00Z"),
    market("nft-b", "assetclaw", "2026-12-12T06:00:00Z"),
    market("old", "assetclaw", "2026-12-10T06:00:00Z"),
  ];
  const open = (item: { closesAt: string }) => Date.parse(item.closesAt) > Date.parse("2026-12-11T16:00:00Z");
  assert.deepEqual(oneOpenAssetClaw(list, open).map((item) => item.id), ["btc", "shalom", "old"]);
});

test("with no open AssetClaw market nothing is hidden", () => {
  const list = [market("btc", "coingecko", "2026-12-12T05:00:00Z"), market("old", "assetclaw", "2026-12-10T06:00:00Z")];
  assert.deepEqual(oneOpenAssetClaw(list, () => false).map((item) => item.id), ["btc", "old"]);
  assert.equal(isAssetClawMarket(market("x", " assetclaw ", "")), true);
  assert.equal(isAssetClawMarket({ id: "y" }), false);
});
