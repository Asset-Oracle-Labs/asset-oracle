import { test } from "node:test";
import assert from "node:assert/strict";
import { sourcePanelLabels } from "../src/utils/dataPanelLabels.ts";

test("CoinMarketCap crypto markets say what they measure", () => {
  assert.equal(sourcePanelLabels("coinmarketcap", "fear_greed", { span: "day" })?.title, "Fear and Greed Index");
  assert.equal(sourcePanelLabels("coinmarketcap", "btc_dominance", {})?.format?.(55.5134), "55.51%");
  assert.equal(sourcePanelLabels("coinmarketcap", "total_market_cap", {})?.format?.(1783655463447), "$1.78T");
  const race = sourcePanelLabels("coinmarketcap", "percent_change_7d_lead", { cmcSlug: "solana", versusCmcSlug: "ethereum" });
  assert.equal(race?.title, "Solana vs Ether");
  assert.deepEqual(race?.headline, { label: "Yes if", value: "Solana rises more" });
  assert.deepEqual(sourcePanelLabels("coinmarketcap", "cmc_rank", { cmcSlug: "bnb" })?.headline, { label: "Yes if", value: "Top 3" });
});

test("CoinMarketCap tokenised assets name the asset, not 'Market data'", () => {
  const tesla = sourcePanelLabels("coinmarketcap-rwa", "tokenized_market_cap", { rwaSlug: "tesla" });
  assert.equal(tesla?.title, "Tokenised Tesla");
  assert.equal(tesla?.format?.(114762848.27), "$114.76M");
  assert.equal(sourcePanelLabels("coinmarketcap-rwa", "tokenized_market_cap", { rwaSlug: "spy" })?.title, "Tokenised S&P 500 ETF");
  assert.equal(sourcePanelLabels("coinmarketcap-rwa", "category_market_cap", { cmcCategory: "Tokenized Treasury Bonds (T-Bonds)" })?.title, "Tokenised Treasury Bonds");
  const lead = sourcePanelLabels("coinmarketcap-rwa", "tokenized_market_cap_lead", { rwaSlug: "tesla", versusRwaSlug: "micron-technology" });
  assert.equal(lead?.title, "Tokenised Tesla vs Micron");
  assert.equal(lead?.headline?.value, "Tesla is worth more");
});

test("FRED series get plain names and how often they come out, never a raw code", () => {
  const twoYear = sourcePanelLabels("fred", "observations.0.value", { seriesId: "DGS2" });
  assert.equal(twoYear?.title, "2-Year Treasury Yield");
  assert.equal(twoYear?.format?.(4.85), "4.85%");
  assert.match(sourcePanelLabels("fred", "observations.0.value", { seriesId: "ICSA" })?.subtitle ?? "", /weekly/);
  assert.match(sourcePanelLabels("fred", "observations.0.value", { seriesId: "CPIAUCNS" })?.subtitle ?? "", /monthly/);
  assert.equal(sourcePanelLabels("fred", "observations.0.value", { seriesId: "T10Y2Y" })?.format?.(0.19), "0.19 pts");
  assert.equal(sourcePanelLabels("fred", "observations.0.value", { seriesId: "UNKNOWN" }), null);
});

test("RWA Pipe funds and official releases name the fund and say what makes YES", () => {
  assert.equal(sourcePanelLabels("rwapipe", "total_tvl", { fundSymbol: "BUIDL" })?.title, "BlackRock BUIDL");
  assert.equal(sourcePanelLabels("rwapipe", "total_tvl", { fundSymbol: "BUIDL" })?.format?.(898115772), "$898.12M");
  assert.equal(sourcePanelLabels("rwapipe", "apy", { fundSymbol: "USYC" })?.tag, "YIELD");
  const official = sourcePanelLabels("official-release", "market-outcome", { officialUrl: "https://www.knbs.or.ke/release-calendar/" });
  assert.equal(official?.subtitle, "knbs.or.ke");
  assert.deepEqual(official?.headline, { label: "Answer", value: "Yes or no" });
  assert.equal(official?.tag, "RELEASE");
});

test("the PAX Gold price card names the token, not 'RWA'", () => {
  const paxg = sourcePanelLabels("defillama", "price", { chain: "ethereum", tokenAddress: "0x45804880De22913dAFE09f4980848ECE6EcbAf78" });
  assert.equal(paxg?.title, "PAX Gold");
  assert.equal(paxg?.format?.(3587.2), "$3,587");
  assert.equal(sourcePanelLabels("defillama", "price", { tokenAddress: "0xabc" }), null);
  assert.equal(sourcePanelLabels("defillama", "pool_apy", {}), null);
});

test("other sources are left to their own labels", () => {
  assert.equal(sourcePanelLabels("coingecko", "price", { coinId: "bitcoin" }), null);
});
