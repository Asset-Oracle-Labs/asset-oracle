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

test("Sports and Digital Assets have sub-tabs including NFL", () => {
  assert.deepEqual(subTabsFor("Sports").map((tab) => tab.label), ["Football", "Basketball", "NFL", "Tennis"]);
  assert.deepEqual(subTabsFor("Digital Assets").map((tab) => tab.label), ["Major Coins", "Stablecoins", "Regional Tokens"]);
  assert.deepEqual(subTabsFor("Economics"), []);
  assert.equal(subTabKeyOf("Economics", { question: "Q?" }), "");
});

test("the Asset Chain RWA token (xend-finance) is a regional token", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will RWA's average price be above 0.01 USD?", resolutionRule: { sourceId: "coingecko", query: { coinId: "xend-finance" } } }), "regional");
});

test("AssetClaw markets (SHALOM, WNT) are regional tokens", () => {
  assert.equal(digitalAssetGroupOf({ question: "Will SHALOM's median price over the next 24 hours be more than 5% higher?", resolutionRule: { sourceId: "assetclaw" } }), "regional");
});
