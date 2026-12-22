import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME_CATEGORIES, marketsInHomeCategory } from "../src/content/homeCategories.ts";

// Home's category row (owner, 22 Dec 2026).
const market = (category: string, sourceId = "", extra: Record<string, unknown> = {}) =>
  ({ question: `${category} ${sourceId}`, category, resolutionRule: { sourceId, query: extra } });

test("the Home category row lists the owner's eight categories in order", () => {
  assert.deepEqual(HOME_CATEGORIES.map((category) => category.label), ["Live", "Crypto", "Sports", "RWA", "Economics", "Culture", "Weather", "Community"]);
});

test("each Home category shows its own markets, and Live shows them all", () => {
  const markets = [
    market("Digital Assets", "coingecko"),
    market("Sports", "football-data"),
    market("RWA", "rwa-pipe"),
    market("Economics", "fred"),
    market("Regional", "wikipedia"),
    market("Regional", "open-meteo", { kind: "temperature_2m_max" }),
    market("Regional", "open-meteo", { kind: "pm2_5" }),
    market("Regional", "human-validation"),
  ];
  const labels = (key: Parameters<typeof marketsInHomeCategory>[1]) => marketsInHomeCategory(markets, key).map((item) => item.question);
  assert.equal(labels("live").length, markets.length);
  assert.deepEqual(labels("crypto"), ["Digital Assets coingecko"]);
  assert.deepEqual(labels("sports"), ["Sports football-data"]);
  assert.deepEqual(labels("rwa"), ["RWA rwa-pipe"]);
  assert.deepEqual(labels("economics"), ["Economics fred"]);
  assert.deepEqual(labels("culture"), ["Regional wikipedia"]);
  assert.deepEqual(labels("weather"), ["Regional open-meteo"]);
  assert.deepEqual(labels("community"), ["Regional human-validation"]);
});

test("the bottom menu bar is gone: the top-right menu is the only phone menu", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /BottomNav/);
  assert.doesNotMatch(readFileSync("src/components/Nav.tsx", "utf8"), /bottom-navigation/);
  // The menu button opens the same list of pages the bar used to show.
  assert.match(readFileSync("src/components/Header.tsx", "utf8"), /<MobileNav\s+items=\{navItems\}/);
});

test("Crypto's subcategories: Quick Rounds, Range Markets, 24 hours, 7 days and NFT", () => {
  const crypto = HOME_CATEGORIES.find((category) => category.key === "crypto")!;
  assert.deepEqual(crypto.subcategories.map((sub) => sub.label), ["Quick Rounds", "Range Markets", "24 hours", "7 days", "NFT"]);
  const coin = (coinId: string, sourceId = "coingecko", query: Record<string, unknown> = {}) =>
    ({ question: coinId, category: "Digital Assets", resolutionRule: { sourceId, query: { coinId, ...query } } });
  const markets = [
    coin("bitcoin"),
    coin("wiki-cat"),
    coin("giant-token"),
    coin("wicrypt", "assetclaw", { tokenSymbol: "WNT" }),
    coin("tether"),
    coin("", "assetclaw", { tokenSymbol: "CLAW" }),
    coin("bitcoin", "coingecko", { groupKey: "range:btc-week" }),
  ];
  const sub = (key: string) => marketsInHomeCategory(markets, "crypto", key).map((market) => `${market.question}:${market.resolutionRule.sourceId}`);
  assert.deepEqual(sub("24h"), ["wiki-cat:coingecko", "giant-token:coingecko", "wicrypt:assetclaw"]);
  assert.deepEqual(sub("7d"), ["tether:coingecko"]);
  assert.deepEqual(sub("nft"), [":assetclaw"]);
  // Quick Rounds and Range Markets show their own sections, so they filter nothing.
  assert.equal(marketsInHomeCategory(markets, "crypto", "quick-rounds").length, markets.length);
  assert.equal(marketsInHomeCategory(markets, "crypto").length, markets.length);
});

test("Zcash, HYPE and XRP join Quick Rounds once their contracts are set (owner, 22 Dec 2026)", async () => {
  const { quickRoundsAssets } = await import("../src/config/quickRoundsAssets.ts");
  const { FEED_MARKETS } = await import("../src/utils/priceFeed.ts");
  const address = "0x" + "2".repeat(40);
  const env = { VITE_TESTNET_QUICK_ROUNDS_ZEC_ADDRESS: address, VITE_TESTNET_QUICK_ROUNDS_HYPE_ADDRESS: address, VITE_TESTNET_QUICK_ROUNDS_XRP_ADDRESS: address };
  assert.deepEqual(quickRoundsAssets(env, true, address).map((asset) => asset.label), ["BTC", "Zcash", "HYPE", "XRP"]);
  assert.deepEqual(quickRoundsAssets({}, true, address).map((asset) => asset.label), ["BTC"]);
  assert.equal(FEED_MARKETS.zec.coinbase, "ZEC-USD");
  assert.equal(FEED_MARKETS.xrp.binance, "XRPUSDT");
});
