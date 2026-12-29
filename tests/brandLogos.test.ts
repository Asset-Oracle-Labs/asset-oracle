import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { brandLogoFor } from "../src/utils/brandLogos.ts";

const cases: Array<[Parameters<typeof brandLogoFor>[0], string]> = [
  [{ query: { coinId: "phoenix-token-2" } }, "phoenix"],
  [{ query: { coinId: "wiki-cat" } }, "wikicat"],
  [{ query: { coinId: "ocicat-token" } }, "ocicat"],
  [{ query: { coinId: "water-rabbit" } }, "water-rabbit"],
  [{ query: { coinId: "giant-token" } }, "giant"],
  [{ query: { coinId: "crepe-2" } }, "crepe"],
  [{ query: { coinId: "tartswap" } }, "tartswap"],
  [{ query: { tokenSymbol: "SHALOM", tokenAddress: "0xf20f989CAf263C513f9183B4Fed88F14Fc04c8dB" } }, "shalom"],
  [{ query: { tokenSymbol: "WNT", tokenAddress: "0xEc6943BB984AED25eC96986898721a7f8aB6212E" } }, "wnt"],
  [{ query: { tokenAddress: "0xEc6943BB984AED25eC96986898721a7f8aB6212E" } }, "wnt"],
  [{ query: { rwaSlug: "tesla" } }, "tesla"],
  [{ query: { rwaSlug: "nvidia" } }, "nvidia"],
  [{ query: { rwaSlug: "apple" } }, "apple"],
  [{ query: { rwaSlug: "spacex" } }, "spacex"],
  [{ query: { rwaSlug: "spy" } }, "spy"],
  [{ sourceId: "coingecko", query: { coinId: "tesla-xstock" } }, "tesla"],
  [{ sourceId: "coingecko", query: { coinId: "nvidia-xstock" } }, "nvidia"],
  [{ sourceId: "coingecko", query: { coinId: "apple-xstock" } }, "apple"],
  [{ sourceId: "coingecko", query: { coinId: "sp500-xstock" } }, "spy"],
  [{ sourceId: "coingecko", query: { coinId: "spacex-xstock" } }, "spacex"],
  [{ sourceId: "coingecko", query: { coinId: "spacex-xstocks" } }, "spacex"],
  [{ query: { chain: "ethereum", tokenAddress: "0x45804880De22913dAFE09f4980848ECE6EcbAf78" } }, "paxg"],
  [{ query: { fundSymbol: "BENJI" } }, "benji"],
  [{ query: { fundSymbol: "BUIDL", cmcSlug: "blackrock-usd-institutional-digital-liquidity-fund" } }, "blackrock"],
  [{ query: { fundSymbol: "USYC", cmcSlug: "hashnote-usyc" } }, "circle"],
  [{ query: { cmcSlug: "hashnote-usyc" } }, "circle"],
  [{ query: { fundSymbol: "USDY" } }, "ondo"],
  [{ query: { cmcSlug: "ondo-short-term-us-government-bond-fund" } }, "ondo"],
  [{ query: { protocol: "ondo-finance" } }, "ondo"],
  [{ metric: "rwa_total_tvl", query: {} }, "defillama"],
  [{ sourceId: "defillama", metric: "pool_apy", query: { poolId: "aa70268e-4b52-42bf-a116-608b370f9501" } }, "aave"],
  [{ sourceId: "defillama", metric: "pool_apy", query: { poolId: "d8c4eff5-c8a9-46fc-a888-057c4c668e72" } }, "sky"],
  [{ sourceId: "defillama", metric: "pool_apy", query: { poolId: "66985a81-9c51-46ca-9977-42b4fe7bc6df" } }, "ethena"],
  [{ sourceId: "defillama", metric: "pool_apy", query: { poolId: "747c1d2a-c668-4682-b9f9-296708a3dd90" } }, "lido"],
  [{ sourceId: "fred", query: { seriesId: "GASREGW" } }, "fuel-pump"],
  [{ sourceId: "ngnmarket", metric: "close", query: { stockIndex: "ASI" } }, "ngx"],
  [{ sourceId: "ngnmarket", metric: "close", query: { stockIndex: "NGXPENSION" } }, "ngx"],
  [{ sourceId: "ngnmarket", metric: "week_abs_change_pct", query: { stockIndex: "ASI" } }, "ngx"],
  [{ sourceId: "mansa", query: { exchangeCode: "JSE", indexName: "All Share" } }, "jse"],
  [{ sourceId: "mansa", query: { exchangeCode: "NSE", indexName: "All Share" } }, "nse-kenya"],
  [{ sourceId: "mansa", query: { exchangeCode: "GSE", indexName: "GSE Composite" } }, "gse"],
  [{ sourceId: "mansa", query: { exchangeCode: "EGX", indexName: "EGX 30" } }, "egx"],
  [{ sourceId: "mansa", query: { exchangeCode: "BRVM", indexName: "BRVM Composite" } }, "brvm"],
  [{ sourceId: "mansa", query: { exchangeCode: "JSE", ticker: "MTN" } }, "mtn"],
  [{ sourceId: "mansa", query: { exchangeCode: "JSE", ticker: "NPN" } }, "jse"],
  // CoinMarketCap market-wide crypto and tokenised groups (owner, 29 Dec 2026).
  [{ sourceId: "coinmarketcap", metric: "fear_greed", query: { span: "day" } }, "fear-greed"],
  [{ sourceId: "coinmarketcap", metric: "fear_greed", query: { span: "week" } }, "fear-greed"],
  [{ sourceId: "coinmarketcap", metric: "btc_dominance", query: { span: "day" } }, "btc-dominance"],
  [{ sourceId: "coinmarketcap", metric: "altcoin_season", query: { span: "week" } }, "altcoin-season"],
  [{ sourceId: "coinmarketcap", metric: "total_market_cap", query: { span: "week" } }, "total-crypto"],
  [{ sourceId: "coinmarketcap", metric: "stablecoin_market_cap", query: { span: "week" } }, "stablecoins"],
  [{ sourceId: "coinmarketcap", metric: "percent_change_7d_lead", query: { span: "week", cmcSlug: "solana", versusCmcSlug: "ethereum" } }, "sol-vs-eth"],
  [{ sourceId: "coinmarketcap", metric: "cmc_rank", query: { span: "week", cmcSlug: "bnb" } }, "bnbchain"],
  [{ sourceId: "coinmarketcap-rwa", metric: "tokenized_market_cap", query: { rwaSlug: "gold" } }, "tokenised-gold"],
  [{ sourceId: "coinmarketcap-rwa", metric: "category_market_cap", query: { cmcCategory: "Tokenized Treasury Bonds (T-Bonds)" } }, "tokenised-treasuries"],
  [{ sourceId: "coinmarketcap-rwa", metric: "tokenized_market_cap_lead", query: { rwaSlug: "tesla", versusRwaSlug: "micron-technology" } }, "tesla"],
];

test("each RWA asset and regional token gets its own logo", () => {
  for (const [rule, file] of cases) {
    assert.equal(brandLogoFor(rule)?.url, `/logos/${file}.webp`, JSON.stringify(rule));
  }
});

test("every logo file exists", () => {
  for (const [, file] of cases) assert.ok(existsSync(new URL(`../public/logos/${file}.webp`, import.meta.url)), file);
});

test("a CoinMarketCap pair other than Solana and Ether gets no Solana-and-Ether picture", () => {
  assert.equal(brandLogoFor({ sourceId: "coinmarketcap", metric: "percent_change_7d_lead", query: { cmcSlug: "bitcoin", versusCmcSlug: "ethereum" } }), null);
  assert.equal(brandLogoFor({ sourceId: "coinmarketcap", metric: "cmc_rank", query: { cmcSlug: "xrp" } }), null);
});

test("other markets keep their provider logo", () => {
  assert.equal(brandLogoFor({ query: { coinId: "bitcoin" } }), null);
  assert.equal(brandLogoFor(undefined), null);
});

test("AssetClaw markets use the AssetClaw logo", () => {
  const rule = { sourceId: "assetclaw", metric: "nft_sales_7d", query: { chain: "assetchain", tokenSymbol: "CLAW", tokenAddress: "0x518673e084a25c0d2a186794f4da0f87543ac0e2" } };
  assert.equal(brandLogoFor(rule)?.url, "/logos/assetclaw.webp");
});

