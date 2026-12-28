import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME_CATEGORIES, defaultSubcategoryKey, isFxRateMarket, isOlderMarket, marketsInHomeCategory } from "../src/content/homeCategories.ts";
import { isCommunityMarket } from "../src/utils/communityMarket.ts";

// Home's category row (owner, 22 Dec 2026).
const market = (category: string, sourceId = "", extra: Record<string, unknown> = {}) =>
  ({ question: `${category} ${sourceId}`, category, resolutionRule: { sourceId, query: extra } });

test("the Home category row under All markets: the owner's seven categories in order, without Live", () => {
  assert.deepEqual(HOME_CATEGORIES.map((category) => category.label), ["Crypto", "Sports", "RWA", "Economics", "Culture", "Weather", "Community"]);
});

test("each Home category shows its own markets", () => {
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
  assert.deepEqual(labels("crypto"), ["Digital Assets coingecko"]);
  assert.deepEqual(labels("sports"), ["Sports football-data"]);
  assert.deepEqual(labels("rwa"), ["RWA rwa-pipe"]);
  assert.deepEqual(labels("economics"), ["Economics fred"]);
  assert.deepEqual(labels("culture"), ["Regional wikipedia"]);
  // Weather holds air quality too since 22 Dec 2026 (its own Air tab since 28 Dec 2026).
  assert.deepEqual(labels("weather"), ["Regional open-meteo", "Regional open-meteo"]);
  assert.deepEqual(labels("community"), ["Regional human-validation"]);
});

test("the old bottom menu (Home, Markets, My Proposals, Portfolio, More) stays gone; the wallet button's menu lists every page", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /BottomNav/);
  assert.doesNotMatch(readFileSync("src/components/Nav.tsx", "utf8"), /bottom-navigation/);
  const header = readFileSync("src/components/Header.tsx", "utf8");
  assert.match(header, /<AccountMenu items=\{navItems\} page=\{page\} onNavigate=\{onNavigate\} \/>/);
  // One menu (owner, 22 Dec 2026): the row of page links and the phone menu button are gone.
  assert.doesNotMatch(header, /DesktopNav|MobileNav|mobile-menu-button/);
});

test("Crypto's subcategories: Quick Rounds, Range, 24 hours, 7 days, NFT and Asset Chain (no All, no Top coins)", () => {
  const crypto = HOME_CATEGORIES.find((category) => category.key === "crypto")!;
  assert.deepEqual(crypto.subcategories.map((sub) => sub.label), ["Quick Rounds", "Range", "24 hours", "7 days", "NFT", "Asset Chain"]);
  const coin = (coinId: string, sourceId = "coingecko", query: Record<string, unknown> = {}, metric = "price") =>
    ({ question: coinId || metric, category: "Digital Assets", resolutionRule: { sourceId, metric, query: { coinId, ...query } } });
  const markets = [
    coin("bitcoin"),
    coin("wiki-cat"),
    coin("giant-token"),
    coin("wicrypt", "assetclaw", { tokenSymbol: "WNT" }, "median_price_change_24h_pct"),
    coin("", "assetclaw", { tokenSymbol: "SHALOM" }, "volume_change_24h_pct"),
    coin("tether"),
    coin("", "assetclaw", { tokenSymbol: "CLAW" }, "nft_mints_24h"),
    coin("", "assetclaw", { tokenSymbol: "CLAW" }, "chain_pulse"),
    coin("", "assetclaw", { tokenSymbol: "CLAW" }, "whale_trades_24h"),
    coin("bitcoin", "coingecko", { groupKey: "range:btc-week" }),
    coin("", "assetchain-network", { startDate: "2026-12-27", endDate: "2026-12-27" }, "transactions"),
  ];
  const sub = (key: string) => marketsInHomeCategory(markets, "crypto", key).map((market) => `${market.question}:${market.resolutionRule.sourceId}`);
  // Owner, 22 Dec 2026: SHALOM and WNT are regional tokens (24 hours) though AssetClaw supplies their data.
  // One market per token (owner, 22 Dec 2026): SHALOM's volume market is no longer a 24-hour market.
  assert.deepEqual(sub("24h"), ["wiki-cat:coingecko", "giant-token:coingecko", "wicrypt:assetclaw"]);
  assert.deepEqual(sub("7d"), ["tether:coingecko"]);
  // NFT: AssetClaw's Genesis sales; the mint market is no longer one of them, and the Pulse and whale trades moved to
  // Asset Chain with the markets about the chain itself (owner, 25 Dec 2026).
  assert.deepEqual(sub("nft"), []);
  assert.deepEqual(sub("asset-chain"), ["chain_pulse:assetclaw", "whale_trades_24h:assetclaw", "transactions:assetchain-network"]);
  assert.equal(isOlderMarket(markets[10]), false);
  // The earlier Bitcoin price market has no Home tab: it shows on Discover's other side (owner, 22 Dec 2026).
  assert.equal(isOlderMarket(markets[0]), true);
  assert.equal(isOlderMarket(markets[1]), false);
  assert.equal(isOlderMarket(markets[9]), false); // a range set keeps its Range place
  // Quick Rounds and Range show their own sections, so they filter nothing.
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

test("Sports tabs (owner, 22 Dec 2026): Soccer, Basketball, NFL, Hockey, UFC and Tennis, each with a picture", () => {
  const sports = HOME_CATEGORIES.find((category) => category.key === "sports")!;
  assert.deepEqual(sports.subcategories.map((sub) => sub.label), ["Soccer", "Basketball", "NFL", "Hockey", "UFC", "Tennis"]);
  for (const sub of sports.subcategories) {
    assert.ok(sub.icon, sub.label);
    assert.ok(existsSync(`public${sub.icon}`), sub.icon);
  }
  const game = (sport: string | null, sourceId: string, question: string) => ({ question, category: "Sports", sport, resolutionRule: { sourceId, query: {} } });
  const markets = [
    game("football", "football-data", "Arsenal v Chelsea"),
    game(null, "api-nba", "Lakers v Celtics"),
    game("american-football", "api-american-football", "Chiefs v Bills"),
    game(null, "api-hockey", "Rangers v Bruins"),
    game("mma", "api-mma", "UFC 310 main event"),
    game("tennis", "livetennisapi", "Sinner v Alcaraz"),
  ];
  const tab = (key: string) => marketsInHomeCategory(markets, "sports", key).map((market) => market.question);
  assert.deepEqual(tab("soccer"), ["Arsenal v Chelsea"]);
  assert.deepEqual(tab("basketball"), ["Lakers v Celtics"]);
  assert.deepEqual(tab("nfl"), ["Chiefs v Bills"]);
  assert.deepEqual(tab("hockey"), ["Rangers v Bruins"]);
  assert.deepEqual(tab("ufc"), ["UFC 310 main event"]);
  assert.deepEqual(tab("tennis"), ["Sinner v Alcaraz"]);
});

test("no category has an All tab; each opens on its first tab, and one without tabs on none (owner, 22 Dec 2026)", () => {
  for (const category of HOME_CATEGORIES) {
    assert.ok(category.subcategories.every((sub) => sub.key !== "all" && sub.label !== "All"), category.label);
  }
  assert.equal(defaultSubcategoryKey("crypto"), "quick-rounds");
  assert.equal(defaultSubcategoryKey("sports"), "soccer");
  assert.equal(defaultSubcategoryKey("rwa"), "stock");
  assert.equal(defaultSubcategoryKey("economics"), "inflation");
  assert.equal(defaultSubcategoryKey("weather"), "temperature");
  assert.equal(defaultSubcategoryKey("culture"), "music");
  // With the live markets: the first tab that has any, so an empty Inflation doesn't open Economics.
  const fx = { question: "Will 1 USD buy more than 1,384.26 NGN at the end of the year?", category: "Economics", resolutionRule: { sourceId: "exchangerate", query: {} } };
  assert.equal(defaultSubcategoryKey("economics", [fx]), "fx-rate");
  assert.equal(defaultSubcategoryKey("economics", []), "inflation");
  assert.equal(defaultSubcategoryKey("crypto", []), "quick-rounds");
});

test("older markets: those no Home tab carries any more go to Discover's other side, not Home or its category rows", async () => {
  const { discoverOtherSections, discoverSections } = await import("../src/content/discover.ts");
  const coin = { id: "1576", question: "Will Bitcoin end the year above $45,600?", category: "Digital Assets", resolutionRule: { sourceId: "coingecko", query: { coinId: "bitcoin" } } };
  const regional = { id: "2", question: "Will WKC rise?", category: "Digital Assets", resolutionRule: { sourceId: "dexscreener", query: {} } };
  const community = { id: "230", question: "Will Asset Oracle go live on mainnet before the end of the year?", category: "Regional", resolutionRule: { sourceId: "human-validation", query: {} } };
  const settled = { ...coin, id: "1500" };
  assert.equal(isOlderMarket(coin), true);
  assert.equal(isOlderMarket(regional), false);
  assert.equal(isOlderMarket(community), false);
  const rows = discoverSections([coin, regional, community]);
  assert.deepEqual(rows.map((row) => [row.key, row.markets.map((market) => market.id)]), [["crypto", ["2"]], ["community", ["230"]]]);
  const other = discoverOtherSections([coin, regional, settled], new Set(["1576", "2"]), new Set(["1500"]), null);
  assert.deepEqual(other.map((row) => [row.label, row.markets.map((market) => market.id)]), [["Older markets", ["1576"]]]);
});

test("Franklin BENJI's automated fund market is RWA > Yield, not Community, though it carries a picture (owner, 22 Dec 2026)", () => {
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const benji = { question: "Will Franklin BENJI's fund value be lower at 27 Dec, 07:30 UTC?", category: "RWA", origin: "AUTOMATED",
    resolutionRule: { sourceId: "rwapipe", metric: "total_tvl", query: { fundSymbol: "BENJI", image } } };
  assert.equal(isCommunityMarket(benji), false);
  assert.deepEqual(marketsInHomeCategory([benji], "community"), []);
  assert.deepEqual(marketsInHomeCategory([benji], "rwa", "yield"), [benji]);
  // A person's proposal with a picture, or one decided by validators, is still Community.
  assert.equal(isCommunityMarket({ ...benji, origin: "MANUAL" }), isCommunityMarket({ ...benji, origin: undefined }));
  assert.equal(isCommunityMarket({ question: "Will Asset Oracle go live on mainnet before the end of the year?", origin: "MANUAL", resolutionRule: { sourceId: "human-validation" } }), true);
});

test("soccer, basketball, NFL, hockey, UFC and tennis markets live on Home's Sports tabs (owner, 22 Dec 2026)", async () => {
  const { isHomeSportsMarket } = await import("../src/utils/marketGroups.ts");
  const game = (sport: string | null, sourceId: string) => ({ question: "Will the home side win?", category: "Sports", sport, resolutionRule: { sourceId, query: {} } });
  for (const [sport, source] of [["football", "football-data"], [null, "api-nba"], ["american-football", "api-american-football"], [null, "api-hockey"], ["mma", "api-mma"], ["tennis", "livetennisapi"]] as const) {
    assert.equal(isHomeSportsMarket(game(sport, source)), true, source);
  }
  assert.equal(isHomeSportsMarket(game("cricket", "cricketdata")), false);
  assert.equal(isHomeSportsMarket({ question: "Bitcoin", category: "Digital Assets", resolutionRule: { sourceId: "coingecko", query: {} } }), false);
  // Home lists every one of them under the Sports tabs.
  assert.match(readFileSync("src/pages/HomePage.tsx", "utf8"), /category\.key === "sports" \? \([\s\S]*?<HomeSportsMarkets markets=\{inCategory\}/);
});

test("Home's top row: Trending (live markets with a stake), Live, Disputed, Refunded and Settled", async () => {
  const { HOME_RAIL_TABS, railMarkets } = await import("../src/content/homeRail.ts");
  assert.deepEqual(HOME_RAIL_TABS.map(([, label]) => label), ["Trending", "Live", "Disputed", "Refunded", "Settled"]);
  const m = (id: string, status: string | null, people = 0, pool = "0") => ({ id, onchainLifecycleStatus: status, participantCount: people, totalStaked: pool });
  const markets = [m("a", "OPEN", 1, "5"), m("b", "OPEN"), m("c", "OPEN", 0, "1"), m("d", "DISPUTED", 3, "9"), m("e", "ARBITRATION"), m("f", "REFUNDABLE", 2, "4"), m("g", "SETTLED", 4, "8")];
  const live = new Set(["a", "b", "c"]);
  const settled = new Set(["g"]);
  const ids = (tab: Parameters<typeof railMarkets>[1]) => railMarkets(markets, tab, live, settled).map((market) => market.id);
  // Even a single stake makes a live market trending.
  assert.deepEqual(ids("trending"), ["a", "c"]);
  assert.deepEqual(ids("live"), ["a", "b", "c"]);
  assert.deepEqual(ids("disputed"), ["d", "e"]);
  assert.deepEqual(ids("refunded"), ["f"]);
  assert.deepEqual(ids("settled"), ["g"]);
});

test("Home: the top row opens on Trending and moves by itself; All markets replaces What would you back?", () => {
  const rail = readFileSync("src/components/HomeMarketRail.tsx", "utf8");
  assert.match(rail, /useHomeViewState<HomeRailTab>\("rail", "trending"\)/);
  assert.match(rail, /autoScroll=\{tab === "trending"\}/);
  const row = readFileSync("src/components/MarketCardRow.tsx", "utf8");
  assert.match(row, /<MarketCard key=/);
  const home = readFileSync("src/pages/HomePage.tsx", "utf8");
  assert.doesNotMatch(home, /What would you back|MarketSpotlight/);
  const order = ["<ConnectAiLine", "<HomeMarketRail", "All markets</h2>", "<HomeCategoryStrip"].map((needle) => home.indexOf(needle));
  assert.ok(order.every((at) => at > 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test("Weather tabs: Temperature, Rain, Air, River, Earthquake, Wave and Fire, with every wave market under Wave (owner, 22, 24 and 28 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "weather")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["Temperature", "Rain", "Air", "River", "Earthquake", "Wave", "Fire"]);
  const markets = [
    market("Regional", "open-meteo", { kind: "temperature_max" }),
    market("Regional", "open-meteo", { kind: "precipitation" }),
    market("Regional", "open-meteo", { kind: "pm2_5" }),
    market("Regional", "open-meteo", { kind: "river_discharge" }),
    market("Regional", "open-meteo", { kind: "wave_height" }),
    market("Regional", "nasa-firms", { metric: "count" }),
    market("Regional", "usgs", { metric: "count" }),
    market("Regional", "open-meteo", { kind: "wind_speed_max" }),
    market("Regional", "wikipedia"),
  ];
  const under = (sub: string) => marketsInHomeCategory(markets, "weather", sub).map((item) => `${item.resolutionRule.sourceId}:${String(item.resolutionRule.query.kind ?? "")}`);
  assert.deepEqual(under("temperature"), ["open-meteo:temperature_max"]);
  // Climate gave way to Rain, Air and River (owner, 28 Dec 2026). No wind markets exist, so any that come later sit
  // under Rain, with any other Open-Meteo market that has no tab of its own.
  assert.deepEqual(under("rain"), ["open-meteo:precipitation", "open-meteo:wind_speed_max"]);
  assert.deepEqual(under("air"), ["open-meteo:pm2_5"]);
  assert.deepEqual(under("river"), ["open-meteo:river_discharge"]);
  assert.deepEqual(under("fire"), ["nasa-firms:"]);
  assert.deepEqual(under("earthquake"), ["usgs:"]);
  assert.deepEqual(under("wave"), ["open-meteo:wave_height"]);
});

// Markets as the generator makes them (testnet, 22 Dec 2026).
const rule = (question: string, category: string, sourceId: string, query: Record<string, unknown> = {}, metric = "") =>
  ({ question, category, resolutionRule: { sourceId, query, metric } });
const RWA_MARKETS = [
  rule("Will tokenized Nvidia (NVDAX) trade below 131 USD?", "RWA", "coingecko", { coinId: "nvidia-xstock" }),
  rule("Will tokenized S&P 500 ETF (SPYX) be above $709?", "RWA", "coingecko", { coinId: "sp500-xstock" }),
  rule("Will tokenized SpaceX (SPCXX) be above $155?", "RWA", "coingecko", { coinId: "spacex-xstocks" }),
  rule("Will tokenized Nasdaq 100 ETF (QQQX) be above $687?", "RWA", "coingecko", { coinId: "nasdaq-xstock" }),
  rule("Will the Tesla (TSLA) tokenized market cap be lower in 7 days?", "RWA", "coinmarketcap-rwa", { rwaSlug: "tesla" }),
  rule("Will tokenised gold (PAXG) trade above 3,795 USD?", "RWA", "defillama", { chain: "ethereum" }, "price"),
  rule("Will Tether Gold (XAUT) be above $4,310?", "RWA", "coingecko", { coinId: "tether-gold" }),
  rule("Will silver (Kinesis KAG) be above $58.20?", "RWA", "coingecko", { coinId: "kinesis-silver" }),
  rule("Will WTI crude oil be above $77.73 a barrel?", "RWA", "fred", { seriesId: "DCOILWTICO" }),
  rule("Will the US petrol price be above $3.05 a gallon?", "RWA", "fred", { seriesId: "GASREGW" }),
  rule("Will total value locked across DeFiLlama's RWA category exceed 2.87B USD?", "RWA", "defillama", {}, "rwa_total_tvl"),
  rule("Will Ondo's tokenized treasuries (TVL) be above $1.2B?", "RWA", "defillama", { protocol: "ondo-yield-assets" }, "tvl"),
  rule("Will Aave's USDC savings rate be higher than 3.2%?", "RWA", "defillama", { poolId: "aa70268e-4b52-42bf-a116-608b370f9501" }, "pool_apy"),
  rule("Will Elon Musk be worth more than $640 billion on Forbes?", "RWA", "official-release", { person: "elon-musk", officialUrl: "https://www.forbes.com/real-time-billionaires/" }),
  rule("Will BlackRock BUIDL's total fund value be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "BUIDL" }),
  rule("Will Franklin BENJI's total fund value be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "BENJI" }),
  rule("Will Ondo USDY's yield be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "USDY" }),
  rule("Will Circle USYC's market cap rise?", "RWA", "coinmarketcap-rwa", { cmcSlug: "hashnote-usyc" }),
  rule("Will Spenda take in more than $2,910,000 in stablecoins this week?", "Regional", "afriflux", { venue: "Spenda" }),
  rule("Will Obiex take in more than $3,290,000 in stablecoins on Mon 28 Dec?", "Regional", "afriflux", { venue: "Obiex" }),
];

test("RWA tabs: Stock, African stocks, Commodities, Fintech, Yield, Wealth; fuel sits under Commodities (owner, 27 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "rwa")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["Stock", "African stocks", "Commodities", "Fintech", "Yield", "Wealth"]);
  const under = (sub: string) => marketsInHomeCategory(RWA_MARKETS, "rwa", sub).map((item) => item.question.split(" ").slice(1, 4).join(" "));
  assert.deepEqual(under("stock"), ["tokenized Nvidia (NVDAX)", "tokenized S&P 500", "tokenized SpaceX (SPCXX)", "tokenized Nasdaq 100", "the Tesla (TSLA)"]);
  // The Fuel tab is gone (owner, 27 Dec 2026): US petrol, and African pump prices later, show under Commodities.
  assert.deepEqual(under("commodities"), ["tokenised gold (PAXG)", "Tether Gold (XAUT)", "silver (Kinesis KAG)", "WTI crude oil", "the US petrol"]);
  assert.deepEqual(under("fintech"), ["Spenda take in", "Obiex take in"]);
  // DeFiLlama's total RWA value and Ondo moved here from Commodities, with the savings rates.
  assert.deepEqual(under("yield"), ["total value locked", "Ondo's tokenized treasuries", "Aave's USDC savings", "BlackRock BUIDL's total", "Franklin BENJI's total", "Ondo USDY's yield", "Circle USYC's market"]);
  assert.deepEqual(under("wealth"), ["Elon Musk be"]);
  // A stock with no data feed yet still lands under Stock by its name.
  assert.equal(marketsInHomeCategory([rule("Will Anthropic's tokenized shares trade above $500?", "RWA", "human-validation")], "rwa", "stock").length, 1);
  // The stablecoin app markets stay out of the other categories.
  assert.equal(marketsInHomeCategory(RWA_MARKETS, "culture").length + marketsInHomeCategory(RWA_MARKETS, "weather").length, 0);
});

test("Economics tabs: Inflation, Interest rate, FX rate (third), Treasury, Unemployment, Growth (owner, 22 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "economics")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["Inflation", "Interest rate", "FX rate", "Treasury", "Unemployment", "Growth"]);
  const markets = [
    rule("Will US CPI inflation be above 2.9%?", "Economics", "bls", { seriesId: "CUUR0000SA0" }),
    rule("Will Nigeria's inflation this year be above 20%?", "Economics", "imf", { indicator: "PCPIPCH", country: "NGA" }),
    rule("Will the Fed cut interest rates at its December 2026 meeting?", "Economics", "fred", { seriesId: "DFEDTARU" }),
    rule("Will the CBN hold its monetary policy rate at the next MPC?", "Economics", "official-release"),
    rule("Will the US 10-year Treasury yield be higher than 4.99%?", "Economics", "fred", { seriesId: "DGS10" }),
    rule("Will the US 2-year Treasury yield be higher than 4.81%?", "Economics", "fred", { seriesId: "DGS2" }),
    rule("Will the US unemployment rate be above 4.4%?", "Economics", "bls", { seriesId: "LNS14000000" }),
    rule("Will 1 USD buy more than 1,500 NGN on the next daily rate?", "Economics", "exchangerate", { base: "USD", quote: "NGN" }),
    rule("Will the VIX close higher than 20.38?", "Economics", "fred", { seriesId: "VIXCLS" }),
    rule("Will one US dollar buy more than 11.8934 Ghanaian cedi at the end of the year?", "Economics", "exchangerate"),
  ];
  const under = (sub: string) => marketsInHomeCategory(markets, "economics", sub).map((item) => item.question);
  assert.deepEqual(under("inflation"), [markets[0].question, markets[1].question]);
  assert.deepEqual(under("interest-rate"), [markets[2].question, markets[3].question]);
  assert.deepEqual(under("treasury"), [markets[4].question, markets[5].question]);
  assert.deepEqual(under("unemployment"), [markets[6].question]);
  // FX rate: every exchange-rate market, and only those.
  assert.deepEqual(under("fx-rate"), [markets[7].question, markets[9].question]);
  // Payrolls under Unemployment; US GDP and the IMF growth outlooks under Growth; African releases in their tabs.
  const more = [
    rule("Will US payrolls grow by more than 150k in December 2026?", "Economics", "bls", { seriesId: "CES0000000001" }),
    rule("Will US GDP growth for Q4 2026 be above 2.1%?", "Economics", "fred", { seriesId: "A191RL1Q225SBEA" }),
    rule("Will the IMF's April 2027 outlook put Nigeria's 2027 growth above 3.4%?", "Economics", "imf", { indicator: "NGDP_RPCH", country: "NGA" }),
    rule("Will Kenya's inflation for December 2026 be higher than the month before? (KNBS)", "Economics", "official-release"),
    rule("Will the SARB cut the repo rate at its January 2027 MPC meeting?", "Economics", "official-release"),
  ];
  assert.deepEqual(marketsInHomeCategory(more, "economics", "unemployment"), [more[0]]);
  assert.deepEqual(marketsInHomeCategory(more, "economics", "growth"), [more[1], more[2]]);
  assert.deepEqual(marketsInHomeCategory(more, "economics", "inflation"), [more[3]]);
  assert.deepEqual(marketsInHomeCategory(more, "economics", "interest-rate"), [more[4]]);
  // VIX is under RWA > Stock, not Economics (owner, 22 Dec 2026).
  assert.equal(marketsInHomeCategory([markets[8]], "economics").length, 0);
  assert.deepEqual(marketsInHomeCategory([markets[8]], "rwa", "stock"), [markets[8]]);
  assert.equal(isOlderMarket(markets[8]), false);
  // The FX range sets go with them, not with Crypto > Range.
  assert.equal(isFxRateMarket(rule("Will 1 USD buy more than 1,359 NGN on the daily rate a week from now?", "Economics", "exchangerate", { groupKey: "range:USD-NGN" })), true);
  assert.equal(isFxRateMarket(rule("Will Bitcoin be above $48,000?", "Digital Assets", "coingecko", { coinId: "bitcoin", groupKey: "range:btc" })), false);
});

test("Range Markets is now Range; Home keeps FX range sets out of it and shows them under FX rate", () => {
  const home = readFileSync("src/pages/HomePage.tsx", "utf8");
  assert.match(home, /rangeMarkets=\{rangeMarkets\.filter\(\(market\) => !isFxRateMarket\(market\)\)\}/);
  assert.match(home, /sub\?\.key === FX_RATE_SUBCATEGORY_KEY && fxRangeMarkets\.length > 0/);
});

test("Live's tab carries a blinking green dot, like Trending's (owner, 22 Dec 2026)", () => {
  assert.match(readFileSync("src/components/HomeMarketRail.tsx", "utf8"), /key === "live" && <span className="home-rail-trending-dot is-live"/);
  assert.match(readFileSync("src/pages/homeCategories.css", "utf8"), /\.home-rail-trending-dot\.is-live,\s*\.home-rail-trending-dot\.is-live::after \{\s*background: #2FD98A;/);
});

test("Benji on the live site: the market list keeps who made each market, so Community can leave the platform's own out", () => {
  // The site's list dropped `origin`, so the fix in isCommunityMarket never saw AUTOMATED (owner, 22 Dec 2026).
  assert.match(readFileSync("src/data/queries.ts", "utf8"), /origin: market\.origin \?\? null,/);
  assert.match(readFileSync("src/pages/HomePage.tsx", "utf8"), /origin\?: "MANUAL" \| "AUTOMATED" \| null;/);
});

test("RWA > Fintech holds the AfriFlux markets, also while they wait for a result; Home's top row leaves older markets out", async () => {
  const { isStablecoinAppMarket, FINTECH_SUBCATEGORY_KEY } = await import("../src/content/homeCategories.ts");
  const obiex = { question: "Will Obiex take in more than $24,800,000 in stablecoins this week?", category: "Regional", resolutionRule: { sourceId: "afriflux", metric: "inflow_usd", query: { venue: "Obiex" } } };
  assert.equal(isStablecoinAppMarket(obiex), true);
  assert.deepEqual(marketsInHomeCategory([obiex], "rwa", FINTECH_SUBCATEGORY_KEY), [obiex]);
  assert.deepEqual(marketsInHomeCategory([obiex], "culture"), []);
  const home = readFileSync("src/pages/HomePage.tsx", "utf8");
  assert.match(home, /sub\?\.key === FINTECH_SUBCATEGORY_KEY\s*\? railMarkets\.filter\(\(market\) => isStablecoinAppMarket\(market\) && !liveMarketIds\.has\(market\.id\) && !settledMarketIds\.has\(market\.id\)/);
  assert.match(home, /const homeRailMarkets = railMarkets\.filter\(\(market\) => !isOlderMarket\(market\)\);/);
  assert.match(home, /<HomeMarketRail markets=\{homeRailMarkets\}/);
});

test("the daily VIX markets sit under RWA > Stock beside the S&P 500 and Nasdaq, and on Discover in the RWA row", async () => {
  const { discoverSections } = await import("../src/content/discover.ts");
  const vix = { question: "Will the VIX close higher than 17.39 on Tue 22 Dec?", category: "Economics", resolutionRule: { sourceId: "fred", metric: "observations.0.value", query: { seriesId: "VIXCLS" } } };
  const treasury = { question: "Will the US 10-year Treasury yield for Tue 22 Dec be higher than 4.98%?", category: "Economics", resolutionRule: { sourceId: "fred", query: { seriesId: "DGS10" } } };
  assert.deepEqual(marketsInHomeCategory([vix, treasury], "rwa", "stock"), [vix]);
  assert.deepEqual(marketsInHomeCategory([vix, treasury], "economics", "treasury"), [treasury]);
  assert.deepEqual(discoverSections([vix, treasury]).map((row) => [row.key, row.markets.length]), [["rwa", 1], ["economics", 1]]);
});

test("RWA: African stocks comes right after Stock and holds NGX and other African markets (owner, 27 Dec 2026)", async () => {
  const { isNigerianStockMarket } = await import("../src/content/homeCategories.ts");
  const tabs = HOME_CATEGORIES.find((category) => category.key === "rwa")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs.slice(0, 2), ["Stock", "African stocks"]);
  const ngx = { question: "Will the NGX All-Share Index close the week above 105,000?", category: "Regional", resolutionRule: { sourceId: "official-release", query: { host: "ngxgroup.com" } } };
  const dangote = { question: "Will Dangote Cement close above N480 on Friday?", category: "Economics", resolutionRule: { sourceId: "official-release", query: {} } };
  const nvidia = { question: "Will tokenized Nvidia (NVDAX) trade below 131 USD?", category: "RWA", resolutionRule: { sourceId: "coingecko", query: { coinId: "nvidia-xstock" } } };
  assert.equal(isNigerianStockMarket(ngx), true);
  assert.deepEqual(marketsInHomeCategory([ngx, dangote, nvidia], "rwa", "african-stocks"), [ngx, dangote]);
  // The bot's own markets: NGX indices (NGN Market) and other exchanges (Mansa). "Oil & Gas" stays out of Commodities.
  const oilGas = { question: "Will the NGX Oil & Gas Index be above 5,757.65 at 4 Jan, 06:00 UTC?", category: "RWA", resolutionRule: { sourceId: "ngnmarket", metric: "close", query: { stockIndex: "NGXOILGAS" } } };
  const jse = { question: "Will the FTSE/JSE Top 40 Index (South Africa) be above 82,500 at 4 Jan, 06:00 UTC?", category: "RWA", resolutionRule: { sourceId: "mansa", metric: "value", query: { exchangeCode: "JSE", indexName: "Top 40" } } };
  assert.deepEqual(marketsInHomeCategory([oilGas, jse, nvidia], "rwa", "african-stocks"), [oilGas, jse]);
  assert.deepEqual(marketsInHomeCategory([oilGas, jse], "rwa", "commodities"), []);
  assert.deepEqual(marketsInHomeCategory([oilGas, jse], "rwa", "stock"), []);
  assert.deepEqual(marketsInHomeCategory([ngx, dangote, nvidia], "rwa", "stock"), [nvidia]);
  assert.deepEqual(marketsInHomeCategory([ngx, dangote], "economics"), []);
  assert.equal(isNigerianStockMarket({ question: "Will Cuba's inflation rise?", category: "Economics", resolutionRule: { sourceId: "imf", query: {} } }), false);
});

test("one market per token: 24 hours keeps the median and 'beat its last-day average' markets; NFT keeps daily sales; Asset Chain has Pulse, whales", () => {
  const rule = (sourceId: string, metric: string, query: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
    ({ question: `${sourceId} ${metric}`, category: "Digital Assets", resolutionRule: { sourceId, metric, query, ...extra } });
  const shalom = { tokenSymbol: "SHALOM", tokenAddress: "0xf20f989caf263c513f9183b4fed88f14fc04c8db" };
  const median = rule("assetclaw", "median_price_change_24h_pct", shalom, { refundIfUnchanged: true });
  const volume = rule("assetclaw", "volume_change_24h_pct", shalom);
  const trades = rule("assetclaw", "trades_change_24h_pct", shalom);
  const oldAverage = rule("coingecko", "market_data.average_price_24h.usd", { coinId: "wiki-cat" });
  const newAverage = rule("coingecko", "market_data.average_price_24h.usd", { coinId: "wiki-cat" }, { refundIfUnchanged: true });
  const mints = rule("assetclaw", "nft_mints_24h", { tokenSymbol: "CLAW" });
  const sales = rule("assetclaw", "nft_sales_24h", { tokenSymbol: "CLAW" });
  const pulse = rule("assetclaw", "chain_pulse", { tokenSymbol: "CLAW" });
  const whales = rule("assetclaw", "whale_trades_24h", { tokenSymbol: "CLAW" });
  const all = [median, volume, trades, oldAverage, newAverage, mints, sales, pulse, whales];
  assert.deepEqual(marketsInHomeCategory(all, "crypto", "24h"), [median, newAverage]);
  assert.deepEqual(marketsInHomeCategory(all, "crypto", "nft"), [sales]);
  assert.deepEqual(marketsInHomeCategory(all, "crypto", "asset-chain"), [pulse, whales]);
  // The dropped types wait on Discover's Older markets until they settle.
  for (const market of [volume, trades, oldAverage, mints]) assert.equal(isOlderMarket(market), true, market.question);
  for (const market of [median, newAverage, sales, pulse, whales]) assert.equal(isOlderMarket(market), false, market.question);
});

test("Highlightly sports land in their Home tabs: soccer, NHL under Hockey, college basketball under Basketball (22 Dec 2026)", async () => {
  const { sportOf } = await import("../src/utils/marketGroups.ts");
  const of = (sourceId: string) => sportOf({ question: "Will A beat B?", resolutionRule: { sourceId, query: {} } } as Parameters<typeof sportOf>[0]);
  assert.equal(of("highlightly-soccer"), "football");
  assert.equal(of("highlightly-nhl"), "hockey");
  assert.equal(of("highlightly-ncaab"), "basketball");
});

test("Support admin page: the Wealth lines tool sets next week's lines (owner, 22 Dec 2026)", () => {
  const desk = readFileSync("src/components/support/SupportDesk.tsx", "utf8");
  assert.match(desk, /\{ value: "wealth", label: "Wealth lines", Tool: WealthLines \}/);
  assert.match(readFileSync("src/markets/marketApi.ts", "utf8"), /"\/wealth-lines\/session"/);
});

test("Support admin page: Save locks after one press until the week's markets are made (owner, 27 Dec 2026)", () => {
  const desk = readFileSync("src/components/support/SupportDesk.tsx", "utf8");
  assert.match(desk, /disabled=\{saving \|\| locked\}/);
  assert.match(desk, /if \(!week\.result \|\| week\.result\.locked \|\| saving\) return;/);
  assert.match(desk, /Lines saved for the week starting Monday \{data\.week\}\. Save opens again once that week's markets are made on Monday\./);
  assert.match(readFileSync("src/components/support/support.css", "utf8"), /\.support-form \.primary-button:disabled \{[^}]*cursor: not-allowed/);
});

test("soccer markets get a tab for each competition, in the owner's order, and fires get their own Weather tab", async () => {
  const { soccerCompetitionOf, soccerCompetitionTabs, HOME_CATEGORIES } = await import("../src/content/homeCategories.ts");
  const match = (competition: string | undefined, competitionKey?: string) => ({
    id: `${competition ?? competitionKey}`, question: "Will Arsenal beat Chelsea?", category: "Sports",
    resolutionRule: { sourceId: "football-data", query: { ...(competition ? { competition } : {}), ...(competitionKey ? { competitionKey } : {}) } },
  }) as never;
  assert.equal(soccerCompetitionOf(match("Premier League")), "premier-league");
  assert.equal(soccerCompetitionOf(match("UEFA Champions League")), "champions-league");
  assert.equal(soccerCompetitionOf(match("Primera Division")), "la-liga");
  assert.equal(soccerCompetitionOf(match("UEFA Europa League", "europa")), "europa");
  assert.equal(soccerCompetitionOf(match(undefined, "fa-cup")), "fa-cup");
  assert.equal(soccerCompetitionOf(match("Campeonato Brasileiro Série A")), "brasileirao");
  assert.equal(soccerCompetitionOf(match(undefined)), "other");
  const tabs = soccerCompetitionTabs([match(undefined), match("Serie A"), match("Premier League"), match("Premier League")]);
  assert.deepEqual(tabs.map((tab) => tab.label), ["Premier League", "Serie A", "Other"]);
  const weather = HOME_CATEGORIES.find((item) => item.key === "weather")!;
  assert.deepEqual(weather.subcategories.map((tab) => tab.label), ["Temperature", "Rain", "Air", "River", "Earthquake", "Wave", "Fire"]);
  const fire = { id: "f", question: "Will Nigeria have more than 120 fires?", category: "Regional", resolutionRule: { sourceId: "nasa-firms", query: { country: "NGA" } } } as never;
  assert.equal(weather.subcategories.find((tab) => tab.key === "fire")!.matches!(fire), true);
  assert.equal(weather.subcategories.find((tab) => tab.key === "rain")!.matches!(fire), false);
});

test("Economics: the fuller free set lands in its tabs (owner, 28 Dec 2026)", () => {
  const set = [
    rule("Will US inflation for December 2026 be above 2.75%?", "Economics", "fred", { seriesId: "CPIAUCNS", units: "pc1" }),
    rule("Will US 10-year inflation expectations for Tue 5 Jan be higher than 2.31%?", "Economics", "fred", { seriesId: "T10YIE" }),
    rule("Will Ghana's inflation for December 2026 be higher than the month before? (GSS)", "Economics", "official-release"),
    rule("Will the ECB hold its deposit facility rate at its February 2027 meeting?", "Economics", "official-release"),
    rule("Will the Bank of England hold Bank Rate at its February 2027 meeting?", "Economics", "official-release"),
    rule("Will the US overnight lending rate (SOFR) for Tue 5 Jan be higher than 3.62%?", "Economics", "fred", { seriesId: "SOFR" }),
    rule("Will the US 30-year mortgage rate for the week of 7 January 2027 be higher than 6.18%?", "Economics", "fred", { seriesId: "MORTGAGE30US" }),
    rule("Will the US 10-year minus 2-year yield gap for Tue 5 Jan be above 0.62 points?", "Economics", "fred", { seriesId: "T10Y2Y" }),
    rule("Will Kenya's 91-day Treasury bill rate rise at the 7 January 2027 auction?", "Economics", "official-release"),
    rule("Will US first-time jobless claims for the week ending 2 January 2027 be higher than 214000?", "Economics", "fred", { seriesId: "ICSA" }),
    rule("Will US employers add more than 64 thousand jobs in December 2026?", "Economics", "fred", { seriesId: "PAYEMS", units: "chg" }),
    rule("Will US job openings for November 2026 be higher than 7146 thousand?", "Economics", "fred", { seriesId: "JTSJOL" }),
    rule("Will the US Weekly Economic Index for the week ending 2 January 2027 be higher than 2.1?", "Economics", "fred", { seriesId: "WEI" }),
    rule("Will US retail sales for December 2026 grow by more than 0.35% on the month?", "Economics", "fred", { seriesId: "RSAFS", units: "pch" }),
    rule("Will South Africa's economy grow in Q4 2026? (Stats SA)", "Economics", "official-release"),
  ];
  const under = (sub: string) => marketsInHomeCategory(set, "economics", sub);
  assert.deepEqual(under("inflation"), set.slice(0, 3));
  assert.deepEqual(under("interest-rate"), set.slice(3, 7));
  assert.deepEqual(under("treasury"), set.slice(7, 9));
  assert.deepEqual(under("unemployment"), set.slice(9, 12));
  assert.deepEqual(under("growth"), set.slice(12, 15));
});

test("Economics: the free extras land in their tabs (owner, 28 Dec 2026)", () => {
  const set = [
    rule("Will euro area inflation for March 2027 be higher than the month before? (Eurostat flash)", "Economics", "official-release"),
    rule("Will UK inflation for December 2026 be higher than the month before? (ONS)", "Economics", "official-release"),
    rule("Will the US 15-year mortgage rate for the week of 7 January 2027 be higher than 5.42%?", "Economics", "fred", { seriesId: "MORTGAGE15US" }),
    rule("Will the UK unemployment rate for September to November 2026 be higher than the period before? (ONS)", "Economics", "official-release"),
    rule("Will the UK economy grow in Q4 2026? (ONS first estimate)", "Economics", "official-release"),
    rule("Will the US financial stress index for the week ending 1 January 2027 be higher than -0.24?", "Economics", "fred", { seriesId: "STLFSI4" }),
  ];
  const under = (sub: string) => marketsInHomeCategory(set, "economics", sub);
  assert.deepEqual(under("inflation"), set.slice(0, 2));
  assert.deepEqual(under("interest-rate"), [set[2]]);
  assert.deepEqual(under("unemployment"), [set[3]]);
  assert.deepEqual(under("growth"), set.slice(4, 6));
});

test("Culture is African culture in five tabs, Reality TV marked Soon (owner, 28 Dec 2026)", () => {
  const culture = HOME_CATEGORIES.find((category) => category.key === "culture")!;
  assert.deepEqual(culture.subcategories.map((sub) => sub.label), ["Music", "Awards", "Nollywood & TV", "Reality TV", "Football stars"]);
  assert.ok(culture.subcategories.find((sub) => sub.key === "reality")?.soon);
  const wiki = (article: string, versusArticle: string, cultureTab?: string) =>
    ({ question: `${article} v ${versusArticle}`, category: "Regional", resolutionRule: { sourceId: "wikipedia", query: { article, versusArticle, ...(cultureTab ? { cultureTab } : {}) } } });
  const grammy = { question: "Will Tems's “Big Daddy” win Best African Music Performance at the 2027 Grammys?", category: "Regional",
    resolutionRule: { sourceId: "official-release", query: { cultureTab: "awards", officialUrl: "https://www.grammy.com/" } } };
  const markets = [
    wiki("Tems", "Ayra_Starr", "music"), wiki("Burna_Boy", "Davido"), wiki("Funke_Akindele", "Toyin_Abraham", "screen"),
    wiki("Victor_Osimhen", "Mohamed_Salah"), wiki("Achraf_Hakimi", "Sadio_Mané", "football"), grammy,
    wiki("Real_Madrid_CF", "FC_Barcelona"), { ...wiki("Bitcoin", ""), resolutionRule: { sourceId: "wikipedia", query: { article: "Bitcoin" } } },
  ];
  const tab = (key: string) => marketsInHomeCategory(markets, "culture", key).map((item) => item.question);
  assert.deepEqual(tab("music"), ["Tems v Ayra_Starr", "Burna_Boy v Davido"]);
  assert.deepEqual(tab("awards"), [grammy.question]);
  assert.deepEqual(tab("screen"), ["Funke_Akindele v Toyin_Abraham"]);
  assert.deepEqual(tab("reality"), []);
  assert.deepEqual(tab("football"), ["Victor_Osimhen v Mohamed_Salah", "Achraf_Hakimi v Sadio_Mané"]);
  // The Grammys markets are validator-decided but made by the platform, so they are not Community markets.
  assert.equal(isCommunityMarket({ ...grammy, origin: "AUTOMATED" }), false);
  // The old non-African page markets fit no tab: they wait on Discover's Older markets until they settle.
  assert.equal(isOlderMarket(markets[6]), true);
  assert.equal(isOlderMarket(markets[7]), true);
  assert.equal(isOlderMarket(markets[0]), false);
  // With no award market live, Culture still opens on the first tab that has one.
  assert.equal(defaultSubcategoryKey("culture", [markets[2]]), "screen");
});

test("Reality TV shows its own line while it has no markets", () => {
  const page = readFileSync("src/pages/HomePage.tsx", "utf8");
  assert.match(page, /sub\?\.soon \?\? `No live \$\{placeLabel\} markets right now\.`/);
  assert.match(page, /home-subcategory-soon/);
});

test("CoinMarketCap markets each show in one tab (owner, 28 Dec 2026)", () => {
  const cmc = (category: string, sourceId: string, query: Record<string, unknown>, question: string) =>
    ({ question, category, resolutionRule: { sourceId, query } });
  const markets = [
    cmc("RWA", "coinmarketcap-rwa", { rwaSlug: "tesla" }, "Will tokenised Tesla's total market value be above $1?"),
    cmc("RWA", "coinmarketcap-rwa", { rwaSlug: "nvidia", versusRwaSlug: "apple" }, "Will tokenised Nvidia be worth more than tokenised Apple?"),
    cmc("RWA", "coinmarketcap-rwa", { rwaSlug: "gold" }, "Will tokenised gold's total market value end the month above $1?"),
    cmc("RWA", "coinmarketcap-rwa", { cmcCategory: "Tokenized Treasury Bonds (T-Bonds)" }, "Will tokenised Treasury bonds' total market value end the month above $1?"),
    cmc("Digital Assets", "coinmarketcap", { span: "day" }, "Will the Crypto Fear and Greed Index be above 47?"),
    cmc("Digital Assets", "coinmarketcap", { span: "week" }, "Will stablecoins' total market value be above $1?"),
    cmc("Digital Assets", "coinmarketcap", { span: "week", cmcSlug: "bnb" }, "Will BNB be in the top 3 coins by market value?"),
  ];
  const placed = new Map<string, string[]>();
  for (const category of HOME_CATEGORIES) {
    // Quick Rounds and Range are views of their own, not lists of markets.
    for (const sub of category.subcategories.filter((item) => "matches" in item && item.matches)) {
      for (const item of marketsInHomeCategory(markets, category.key, sub.key)) {
        placed.set(item.question, [...(placed.get(item.question) ?? []), `${category.key}/${sub.key}`]);
      }
    }
  }
  assert.deepEqual(markets.map((item) => placed.get(item.question)), [
    ["rwa/stock"], ["rwa/stock"], ["rwa/commodities"], ["rwa/yield"], ["crypto/24h"], ["crypto/7d"], ["crypto/7d"],
  ]);
});
