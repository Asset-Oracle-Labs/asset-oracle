import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME_CATEGORIES, defaultSubcategoryKey, marketsInHomeCategory } from "../src/content/homeCategories.ts";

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
  // Weather holds air quality too since 22 Dec 2026 (Climate tab).
  assert.deepEqual(labels("weather"), ["Regional open-meteo", "Regional open-meteo"]);
  assert.deepEqual(labels("community"), ["Regional human-validation"]);
});

test("the old bottom menu (Home, Markets, My Proposals, Portfolio, More) stays gone; the top-right menu still lists every page", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /BottomNav/);
  assert.doesNotMatch(readFileSync("src/components/Nav.tsx", "utf8"), /bottom-navigation/);
  assert.match(readFileSync("src/components/Header.tsx", "utf8"), /<MobileNav\s+items=\{navItems\}/);
});

test("Crypto's subcategories: All, Quick Rounds, Range Markets, 24 hours, 7 days and NFT", () => {
  const crypto = HOME_CATEGORIES.find((category) => category.key === "crypto")!;
  assert.deepEqual(crypto.subcategories.map((sub) => sub.label), ["All", "Quick Rounds", "Range Markets", "24 hours", "7 days", "NFT"]);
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
  ];
  const sub = (key: string) => marketsInHomeCategory(markets, "crypto", key).map((market) => `${market.question}:${market.resolutionRule.sourceId}`);
  // Owner, 22 Dec 2026: SHALOM and WNT are regional tokens (24 hours) though AssetClaw supplies their data.
  assert.deepEqual(sub("24h"), ["wiki-cat:coingecko", "giant-token:coingecko", "wicrypt:assetclaw", "volume_change_24h_pct:assetclaw"]);
  assert.deepEqual(sub("7d"), ["tether:coingecko"]);
  // NFT: only AssetClaw's own markets (Genesis NFTs, the Pulse, whale trades).
  assert.deepEqual(sub("nft"), ["nft_mints_24h:assetclaw", "chain_pulse:assetclaw", "whale_trades_24h:assetclaw"]);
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

test("Sports tabs (owner, 22 Dec 2026): All, Soccer, Basketball, NFL, Hockey, UFC and Tennis, each with a picture", () => {
  const sports = HOME_CATEGORIES.find((category) => category.key === "sports")!;
  assert.deepEqual(sports.subcategories.map((sub) => sub.label), ["All", "Soccer", "Basketball", "NFL", "Hockey", "UFC", "Tennis"]);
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
  assert.equal(tab("all").length, markets.length);
  assert.deepEqual(tab("soccer"), ["Arsenal v Chelsea"]);
  assert.deepEqual(tab("basketball"), ["Lakers v Celtics"]);
  assert.deepEqual(tab("nfl"), ["Chiefs v Bills"]);
  assert.deepEqual(tab("hockey"), ["Rangers v Bruins"]);
  assert.deepEqual(tab("ufc"), ["UFC 310 main event"]);
  assert.deepEqual(tab("tennis"), ["Sinner v Alcaraz"]);
});

test("a category with subcategories opens on All; one without opens on none", () => {
  assert.equal(defaultSubcategoryKey("crypto"), "all");
  assert.equal(defaultSubcategoryKey("sports"), "all");
  assert.equal(defaultSubcategoryKey("rwa"), "all");
  assert.equal(defaultSubcategoryKey("culture"), null);
});

test("soccer, basketball, NFL, hockey, UFC and tennis markets moved off the Markets page to Home (owner, 22 Dec 2026)", async () => {
  const { isHomeSportsMarket } = await import("../src/utils/marketGroups.ts");
  const game = (sport: string | null, sourceId: string) => ({ question: "Will the home side win?", category: "Sports", sport, resolutionRule: { sourceId, query: {} } });
  for (const [sport, source] of [["football", "football-data"], [null, "api-nba"], ["american-football", "api-american-football"], [null, "api-hockey"], ["mma", "api-mma"], ["tennis", "livetennisapi"]] as const) {
    assert.equal(isHomeSportsMarket(game(sport, source)), true, source);
  }
  assert.equal(isHomeSportsMarket(game("cricket", "cricketdata")), false);
  assert.equal(isHomeSportsMarket({ question: "Bitcoin", category: "Digital Assets", resolutionRule: { sourceId: "coingecko", query: {} } }), false);
  const app = readFileSync("src/App.tsx", "utf8");
  assert.match(app, /markets=\{filteredMarkets\.filter\(\(market\) => !isRangeMarket\(market\) && !isHomeSportsMarket\(market\)\)\}/);
  assert.match(app, /closingSoonMarkets=\{activeMarkets\.filter\(\(market\) => !isRangeMarket\(market\) && !isHomeSportsMarket\(market\)\)\}/);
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
  assert.match(rail, /useState<HomeRailTab>\("trending"\)/);
  assert.match(rail, /autoScroll=\{tab === "trending"\}/);
  const row = readFileSync("src/components/MarketCardRow.tsx", "utf8");
  assert.match(row, /<MarketCard key=/);
  const home = readFileSync("src/pages/HomePage.tsx", "utf8");
  assert.doesNotMatch(home, /What would you back|MarketSpotlight/);
  const order = ["<ConnectAiLine", "<HomeMarketRail", "All markets</h2>", "<HomeCategoryStrip"].map((needle) => home.indexOf(needle));
  assert.ok(order.every((at) => at > 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test("Weather tabs: Temperature, Climate, Earthquake and Wind (owner, 22 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "weather")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["All", "Temperature", "Climate", "Earthquake", "Wind"]);
  const markets = [
    market("Regional", "open-meteo", { kind: "temperature_max" }),
    market("Regional", "open-meteo", { kind: "precipitation" }),
    market("Regional", "open-meteo", { kind: "pm2_5" }),
    market("Regional", "open-meteo", { kind: "wave_height" }),
    market("Regional", "nasa-firms", { metric: "count" }),
    market("Regional", "usgs", { metric: "count" }),
    market("Regional", "open-meteo", { kind: "wind_speed_max" }),
    market("Regional", "wikipedia"),
  ];
  const under = (sub: string) => marketsInHomeCategory(markets, "weather", sub).map((item) => `${item.resolutionRule.sourceId}:${String(item.resolutionRule.query.kind ?? "")}`);
  assert.equal(under("all").length, 7);
  assert.deepEqual(under("temperature"), ["open-meteo:temperature_max"]);
  assert.deepEqual(under("climate"), ["open-meteo:precipitation", "open-meteo:pm2_5", "open-meteo:wave_height", "nasa-firms:"]);
  assert.deepEqual(under("earthquake"), ["usgs:"]);
  assert.deepEqual(under("wind"), ["open-meteo:wind_speed_max"]);
});

// Markets as the generator makes them (testnet, 22 Dec 2026).
const rule = (question: string, category: string, sourceId: string, query: Record<string, unknown> = {}) =>
  ({ question, category, resolutionRule: { sourceId, query } });
const RWA_MARKETS = [
  rule("Will tokenized Nvidia (NVDAX) trade below 131 USD?", "RWA", "coingecko", { coinId: "nvidia-xstock" }),
  rule("Will tokenized S&P 500 ETF (SPYX) be above $709?", "RWA", "coingecko", { coinId: "sp500-xstock" }),
  rule("Will tokenized SpaceX (SPCXX) be above $155?", "RWA", "coingecko", { coinId: "spacex-xstocks" }),
  rule("Will tokenized Nasdaq 100 ETF (QQQX) be above $687?", "RWA", "coingecko", { coinId: "nasdaq-xstock" }),
  rule("Will the Tesla (TSLA) tokenized market cap be lower in 7 days?", "RWA", "coinmarketcap-rwa", { rwaSlug: "tesla" }),
  rule("Will tokenised gold (PAXG) trade above 3,795 USD?", "RWA", "defillama", { chain: "ethereum" }),
  rule("Will total value locked across DeFiLlama's RWA category exceed 2.87B USD?", "RWA", "defillama"),
  rule("Will BlackRock BUIDL's total fund value be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "BUIDL" }),
  rule("Will Franklin BENJI's total fund value be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "BENJI" }),
  rule("Will Ondo USDY's yield be lower in 7 days?", "RWA", "rwapipe", { fundSymbol: "USDY" }),
  rule("Will Circle USYC's market cap rise?", "RWA", "coinmarketcap-rwa", { cmcSlug: "hashnote-usyc" }),
  rule("Will Spenda take in more than $2,910,000 in stablecoins this week?", "Regional", "afriflux", { venue: "Spenda" }),
];

test("RWA tabs: Stock, Commodities, Fintech, Yield, Wealth, each with its own markets (owner, 22 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "rwa")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["All", "Stock", "Commodities", "Fintech", "Yield", "Wealth"]);
  const under = (sub: string) => marketsInHomeCategory(RWA_MARKETS, "rwa", sub).map((item) => item.question.split(" ").slice(1, 4).join(" "));
  assert.equal(marketsInHomeCategory(RWA_MARKETS, "rwa", "all").length, RWA_MARKETS.length);
  assert.deepEqual(under("stock"), ["tokenized Nvidia (NVDAX)", "tokenized S&P 500", "tokenized SpaceX (SPCXX)", "tokenized Nasdaq 100", "the Tesla (TSLA)"]);
  assert.deepEqual(under("commodities"), ["tokenised gold (PAXG)", "total value locked"]);
  assert.deepEqual(under("fintech"), ["Spenda take in"]);
  assert.deepEqual(under("yield"), ["BlackRock BUIDL's total", "Franklin BENJI's total", "Ondo USDY's yield", "Circle USYC's market"]);
  assert.deepEqual(under("wealth"), []);
  // A stock with no data feed yet still lands under Stock by its name.
  assert.equal(marketsInHomeCategory([rule("Will Anthropic's tokenized shares trade above $500?", "RWA", "human-validation")], "rwa", "stock").length, 1);
  // The stablecoin app markets stay out of the other categories.
  assert.equal(marketsInHomeCategory(RWA_MARKETS, "culture").length + marketsInHomeCategory(RWA_MARKETS, "weather").length, 0);
});

test("Economics tabs: Inflation, Interest rate, Treasury, Unemployment, local and international (owner, 22 Dec 2026)", () => {
  const tabs = HOME_CATEGORIES.find((category) => category.key === "economics")!.subcategories.map((sub) => sub.label);
  assert.deepEqual(tabs, ["All", "Inflation", "Interest rate", "Treasury", "Unemployment"]);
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
  ];
  const under = (sub: string) => marketsInHomeCategory(markets, "economics", sub).map((item) => item.question);
  assert.equal(under("all").length, markets.length);
  assert.deepEqual(under("inflation"), [markets[0].question, markets[1].question]);
  assert.deepEqual(under("interest-rate"), [markets[2].question, markets[3].question]);
  assert.deepEqual(under("treasury"), [markets[4].question, markets[5].question]);
  assert.deepEqual(under("unemployment"), [markets[6].question]);
});

test("Live's tab carries a blinking green dot, like Trending's (owner, 22 Dec 2026)", () => {
  assert.match(readFileSync("src/components/HomeMarketRail.tsx", "utf8"), /key === "live" && <span className="home-rail-trending-dot is-live"/);
  assert.match(readFileSync("src/pages/homeCategories.css", "utf8"), /\.home-rail-trending-dot\.is-live,\s*\.home-rail-trending-dot\.is-live::after \{\s*background: #2FD98A;/);
});
