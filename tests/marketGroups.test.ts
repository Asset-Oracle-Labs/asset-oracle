import { test } from "node:test";
import assert from "node:assert/strict";
import { digitalAssetGroupOf, sportOf, subTabKeyOf, subTabsFor } from "../src/utils/marketGroups.ts";

test("a stored sport decides the game", () => {
  assert.equal(sportOf({ question: "Will A beat B?", sport: "basketball" }), "basketball");
});

test("older markets are sorted by their wording, and football is the default", () => {
  assert.equal(sportOf({ question: "Will the Lakers win this NBA game?" }), "basketball");
  assert.equal(sportOf({ question: "Will Alcaraz win at Wimbledon?" }), "tennis");
  assert.equal(sportOf({ question: "Will Arsenal beat Chelsea?" }), "football");
});

test("regional tokens come from DexScreener", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will X exceed $1?", resolutionRule: { sourceId: "dexscreener" } }), "regional");
});

test("Asset Chain token markets are regional tokens", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will WNT have at least 500 transfers?", resolutionRule: { sourceId: "assetchain" } }), "regional");
});

test("stablecoins are recognised by wording", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will USDT stay above $0.99?", resolutionRule: { sourceId: "coingecko" } }), "stablecoin");
});

test("the naira and rand stablecoins are found by their CoinGecko id", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will Compliant Naira trade at or above 0.995 NGN?", resolutionRule: { sourceId: "coingecko", query: { coinId: "compliant-naira" } } }), "stablecoin");
  assert.equal(digitalAssetGroupOf({ question: "Will ZARP hold its value?", resolutionRule: { sourceId: "coingecko", query: { coinId: "zarp-stablecoin" } } }), "stablecoin");
});

test("everything else in Digital Assets is a major coin", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will Bitcoin close above $100,000?", resolutionRule: { sourceId: "coingecko" } }), "major");
});

test("Sports, Digital Assets, Regional and Economics have sub-tabs", () => {
  assert.deepEqual(subTabsFor("Sports").map((tab) => tab.label), ["Football", "Basketball", "NFL", "Tennis", "Cricket", "UFC / MMA", "Rugby", "Formula 1"]);
  assert.deepEqual(subTabsFor("Digital Assets").map((tab) => tab.label), ["Major Coins", "Stablecoins", "Regional Tokens"]);
  assert.deepEqual(subTabsFor("Regional").map((tab) => tab.key), ["weather", "environment", "earth", "culture", "apps", "fuel", "community"]);
  // Stablecoin Apps (AfriFlux) show on testnet too, now that testnet opens them (14 Dec 2026).
  assert.deepEqual(subTabsFor("Regional", true).map((tab) => tab.key), ["weather", "environment", "earth", "culture", "apps", "fuel", "community"]);
  assert.deepEqual(subTabsFor("Economics").map((tab) => tab.key), ["african-fx", "global-fx", "global-data", "ngx"]);
  // Paid-later sources keep their tab with a "Not available yet" note (Milestone 3).
  assert.deepEqual([...subTabsFor("Sports"), ...subTabsFor("Regional"), ...subTabsFor("Economics")].filter((tab) => tab.unavailable).map((tab) => tab.key), ["fuel", "ngx"]);
  assert.deepEqual(subTabsFor("RWA"), []);
  assert.equal(subTabKeyOf("RWA", { question: "Q?" }), "");
});

test("Regional and Economics markets fall into the right sub-tab", () => {
  assert.equal(subTabKeyOf("Regional", { question: "Will it rain in Lagos on Friday 4 December?", resolutionRule: { sourceId: "open-meteo" } }), "weather");
  assert.equal(subTabKeyOf("Regional", { question: "Will Lagos' air be dirtier than usual?", resolutionRule: { sourceId: "open-meteo", query: { kind: "pm2_5" } as never } }), "environment");
  assert.equal(subTabKeyOf("Regional", { question: "Will more than 3 earthquakes strike?", resolutionRule: { sourceId: "usgs" } }), "earth");
  assert.equal(subTabKeyOf("Regional", { question: "Will NASA satellites detect more than 400 fires in Nigeria?", resolutionRule: { sourceId: "nasa-firms" } }), "earth");
  assert.equal(subTabKeyOf("Regional", { question: "Will Burna Boy's page get more views than Davido's?", resolutionRule: { sourceId: "wikipedia" } }), "culture");
  assert.equal(subTabKeyOf("Regional", { question: "Will Lagos open the new bridge by June?", resolutionRule: { sourceId: "human-validation" } }), "community");
  assert.equal(subTabKeyOf("Economics", { question: "Q?", resolutionRule: { sourceId: "exchangerate", query: { base: "USD", quote: "NGN" } } }), "african-fx");
  assert.equal(subTabKeyOf("Economics", { question: "Q?", resolutionRule: { sourceId: "exchangerate", query: { base: "EUR", quote: "USD" } } }), "global-fx");
  assert.equal(subTabKeyOf("Economics", { question: "Q?", resolutionRule: { sourceId: "bls" } }), "global-data");
});

test("the Asset Chain RWA token (xend-finance) is a regional token", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will RWA's average price be above 0.01 USD?", resolutionRule: { sourceId: "coingecko", query: { coinId: "xend-finance" } } }), "regional");
});

test("AssetClaw markets (SHALOM, WNT) are regional tokens", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will SHALOM's median price over the next 24 hours be more than 5% higher?", resolutionRule: { sourceId: "assetclaw" } }), "regional");
});

test("duration tabs follow when a market closes", async () => {
  const { durationOf } = await import("../src/utils/marketGroups.ts");
  const now = Date.parse("2026-12-05T06:00:00Z");
  const at = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
  assert.equal(durationOf(at(20), now), "today");
  assert.equal(durationOf(at(100), now), "week");
  assert.equal(durationOf(at(24 * 20), now), "month");
  assert.equal(durationOf(at(24 * 200), now), "year");
  assert.equal(durationOf(at(-1), now), null);
});
