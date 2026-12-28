import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rwaPanelLabels } from "../src/utils/rwaPanelLabels.ts";

const card = (source: string, metric: string, query: Record<string, unknown>) => rwaPanelLabels(source, metric, query);

test("Yield rate cards show a rate in percent, not TVL in dollars", () => {
  const model = card("defillama", "pool_apy", { poolId: "aa70268e-4b52-42bf-a116-608b370f9501" });
  assert.equal(model?.tag, "RATE");
  assert.equal(model?.title, "Aave USDC");
  assert.match(model?.subtitle ?? "", /Savings rate/);
  assert.equal(model?.format?.(3.5694), "3.57%");
  assert.equal(card("defillama", "pool_apy", { poolId: "747c1d2a-c668-4682-b9f9-296708a3dd90" })?.title, "Lido stETH");
});

test("the US petrol card has a name and a price per gallon", () => {
  const model = card("fred", "observations.0.value", { seriesId: "GASREGW" });
  assert.equal(model?.title, "US Petrol Price");
  assert.equal(model?.tag, "FUEL PRICE");
  assert.equal(model?.format?.(3.324), "$3.324");
});

test("African stocks cards name their index or share", () => {
  assert.equal(card("ngnmarket", "close", { stockIndex: "ASI" })?.title, "NGX All-Share Index");
  assert.equal(card("ngnmarket", "close", { stockIndex: "NGXOILGAS" })?.title, "NGX Oil & Gas Index");
  assert.equal(card("ngnmarket", "week_abs_change_pct", { stockIndex: "ASI" })?.format?.(2), "2%");
  assert.equal(card("mansa", "value", { exchangeCode: "JSE", indexName: "All Share" })?.title, "JSE All Share Index");
  assert.equal(card("mansa", "value", { exchangeCode: "NSE", indexName: "All Share" })?.title, "NSE All Share Index");
  assert.equal(card("mansa", "value", { exchangeCode: "GSE", indexName: "GSE Composite" })?.title, "GSE Composite Index");
  assert.equal(card("mansa", "value", { exchangeCode: "EGX", indexName: "EGX 30" })?.title, "EGX 30 Index");
  assert.equal(card("mansa", "value", { exchangeCode: "BRVM", indexName: "BRVM Composite" })?.subtitle, "West Africa stock market");
  const mtn = card("mansa", "value", { exchangeCode: "JSE", ticker: "MTN" });
  assert.equal(mtn?.title, "MTN Group");
  assert.equal(mtn?.tag, "SHARE PRICE");
});

test("other markets keep their own labels", () => {
  assert.equal(card("defillama", "rwa_total_tvl", {}), null);
  assert.equal(card("fred", "observations.0.value", { seriesId: "DCOILWTICO" }), null);
  assert.equal(card("coingecko", "price", { coinId: "bitcoin" }), null);
});

test("the card's data panel uses these labels", () => {
  assert.match(readFileSync("src/components/MarketDataPanel.tsx", "utf8"), /rwaPanelLabels\(source, metric, query\)/);
});
