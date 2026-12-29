/**
 * The category row under Home's "All markets" (owner, 22 Dec 2026): Crypto, Sports, RWA, Economics, Culture, Weather
 * and Community, in that order, on one line that scrolls sideways. Live left this row the same day for the top row's
 * Live tab. A tap shows that category's live markets below. A category's subcategories show as a second row once it is picked; an empty list shows none.
 * Crypto (owner, 22 Dec 2026): Quick Rounds, Range, 24 hours, 7 days and NFT. A 15-minute tab was dropped
 * the same day: Zcash, HYPE and XRP joined the 5-minute Quick Rounds instead.
 * Sports (owner, 22 Dec 2026): Soccer, Basketball, NFL, Hockey, UFC and Tennis, each with its own picture.
 * RWA (owner, 22 Dec 2026): Stock, African stocks (Nigerian stocks until 27 Dec 2026), Commodities, Yield, Real estate and Wealth
 * (Fintech left on 29 Dec 2026 with the AfriFlux markets; Real estate joined the same day). Economics: Inflation, Interest rate, FX rate,
 * Treasury and Unemployment.
 * No "All" tab (owner, 22 Dec 2026): people pick a subcategory directly, and a category opens on its first tab.
 */
import { isCommunityMarket } from "../utils/communityMarket";
import { cultureTabOf, digitalAssetGroupOf, regionalGroupOf, sportOf, type CultureTab, type SportKey } from "../utils/marketGroups";

export type HomeCategoryMarket = {
  question: string;
  description?: string | null;
  category: string;
  closesAt?: string;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null; query?: Record<string, unknown> | null; refundIfUnchanged?: boolean | null } | null;
};

/**
 * A subcategory either filters the live markets (`matches`) or shows a section of its own as it is on the Markets
 * page (`view`: Quick Rounds or the range markets).
 */
export type HomeSubcategory =
  // `soon`: a tab whose markets are not open yet shows a Soon badge and this line in place of "No live ... markets".
  | { key: string; label: string; icon?: string; soon?: string; matches: (market: HomeCategoryMarket) => boolean; view?: undefined }
  | { key: string; label: string; icon?: string; soon?: undefined; view: "quick-rounds" | "range"; matches?: undefined };

/** Economics > FX rate: exchange-rate markets that aren't range sets (those are under Crypto > Range). */
export const FX_RATE_SUBCATEGORY_KEY = "fx-rate";

export type HomeCategory = {
  key: "crypto" | "sports" | "rwa" | "economics" | "culture" | "weather" | "community";
  label: string;
  matches: (market: HomeCategoryMarket) => boolean;
  /** Filled in once the owner names them. */
  subcategories: HomeSubcategory[];
};

const sourceOf = (market: HomeCategoryMarket) => String(market.resolutionRule?.sourceId ?? "").trim().toLowerCase();
// Same test as utils/outcomeGroups isRangeMarket: a range set's markets share a "range:" group key.
const isRange = (market: HomeCategoryMarket) => String(market.resolutionRule?.query?.groupKey ?? "").trim().toLowerCase().startsWith("range:");
/**
 * AssetClaw's own markets (owner, 22 Dec 2026): its Genesis NFT mints and sales, the Asset Chain Pulse and whale trades.
 * SHALOM, WNT and the other token markets read from AssetClaw too, but they are regional token markets (24 hours).
 */
const ASSETCLAW_OWN_METRICS = /^(nft_|chain_pulse$|whale_trades_)/;
const isNftMarket = (market: HomeCategoryMarket) => sourceOf(market) === "assetclaw"
  && ASSETCLAW_OWN_METRICS.test(String(market.resolutionRule?.metric ?? "").trim().toLowerCase());
const metricOf = (market: HomeCategoryMarket) => String(market.resolutionRule?.metric ?? "").trim().toLowerCase();
/**
 * The AssetClaw markets Crypto > NFT keeps (owner, 22 Dec 2026): Genesis 625 sales (daily, since a 7-day count cannot
 * be read after staking closes; older weekly ones stay too), the daily Asset Chain Pulse and daily whale trades. The
 * Genesis mint markets wait on Discover's Older markets.
 */
const NFT_TAB_METRICS = new Set(["nft_sales_24h", "nft_sales_7d"]);
const isNftTabMarket = (market: HomeCategoryMarket) => isNftMarket(market) && NFT_TAB_METRICS.has(metricOf(market));
/**
 * Crypto > Asset Chain (owner, 25 Dec 2026): markets about the Asset Chain blockchain itself, its daily transactions,
 * DEX volume and value locked, with AssetClaw's Asset Chain Pulse and whale trades, which moved here from NFT.
 */
const ASSET_CHAIN_TAB_ASSETCLAW_METRICS = new Set(["chain_pulse", "whale_trades_24h"]);
const isAssetChainTabMarket = (market: HomeCategoryMarket) => sourceOf(market) === "assetchain-network"
  || (sourceOf(market) === "assetclaw" && ASSET_CHAIN_TAB_ASSETCLAW_METRICS.has(metricOf(market)));
/**
 * One market per 24-hour token (owner, 22 Dec 2026): SHALOM, WNT and the other Asset Chain tokens keep only the median
 * price market, and the CoinGecko tokens (WKC, GTAN, Xend Finance and the rest) only "beat its last-day average"
 * (refunded when unchanged). The volume and trades markets and the old 3% above and below markets wait on Discover's
 * Older markets until they settle.
 */
function isCurrentTokenMarket(market: HomeCategoryMarket): boolean {
  const metric = metricOf(market);
  if (sourceOf(market) === "assetclaw" && /^(volume|trades)_change_24h_pct$/.test(metric)) return false;
  if (sourceOf(market) === "coingecko" && /^market_data\.average_price_24h\./.test(metric)) return market.resolutionRule?.refundIfUnchanged === true;
  return true;
}

const isRegionalGroup = (market: HomeCategoryMarket, group: ReturnType<typeof regionalGroupOf>) =>
  market.category === "Regional" && regionalGroupOf(market as Parameters<typeof regionalGroupOf>[0]) === group;

const queryText = (market: HomeCategoryMarket, key: string) => {
  const value = market.resolutionRule?.query?.[key];
  return typeof value === "string" ? value.trim().toLowerCase() : "";
};
const wordingOf = (market: HomeCategoryMarket) => `${market.question} ${market.description ?? ""}`.toLowerCase();

/**
 * RWA tabs (owner, 22 Dec 2026). Each is told apart by the data the market resolves from, with its wording as a
 * fallback for assets that have no market yet (Anthropic) or that a proposer opened by hand.
 * Stock: tokenised shares (xStocks on CoinGecko, CoinMarketCap's tokenized stocks): Nvidia, S&P 500, SpaceX, Nasdaq,
 * Apple, Tesla and Anthropic once there is one.
 */
/** CoinMarketCap RWA slugs that are commodities (owner, 28 Dec 2026: tokenised gold under Commodities). */
const CMC_COMMODITY_SLUGS = new Set(["gold", "silver"]);
const STOCK_WORDS = /\b(nvidia|nvda|apple|aapl|tesla|tsla|spacex|spcx|s&p 500|spy|nasdaq|qqq|anthropic)/;
function isStockMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "coingecko" && queryText(market, "coinId").includes("xstock")) return true;
  // CoinMarketCap's tokenised value of a stock across issuers, or one stock against another (owner, 28 Dec 2026).
  // Gold and silver are commodities, not stocks.
  if (sourceOf(market) === "coinmarketcap-rwa" && queryText(market, "rwaSlug")) return !CMC_COMMODITY_SLUGS.has(queryText(market, "rwaSlug"));
  return !isYieldMarket(market) && STOCK_WORDS.test(wordingOf(market));
}

/**
 * VIX (owner, 22 Dec 2026): the stock market's fear gauge, worked out from S&P 500 options. Its daily markets are
 * Economics markets (FRED's VIXCLS series), but Home shows them under RWA > Stock, beside the S&P 500 and Nasdaq,
 * and not under Economics.
 */
export function isVixMarket(market: HomeCategoryMarket): boolean {
  if (queryText(market, "seriesId") === "vixcls") return true;
  return market.category === "Economics" && /\b(vix|volatility index)\b/.test(wordingOf(market));
}

/**
 * Nigerian stocks (owner, 22 Dec 2026): the Nigerian Exchange (NGX) All-Share Index and NGX-listed shares, whatever
 * category their market was filed under. Told apart by the publisher's site in the rule or by the wording.
 */
const NGX_WORDS = /\b(ngx|nigerian exchange|nigerian stock|all-share|asi index|dangote cement|mtn nigeria|mtnn|airtel africa|bua cement|bua foods|zenith bank|gtco|guaranty trust|access holdings|first ?holdco|uba|seplat|nestle nigeria|nigerian breweries|transcorp|aradel)\b/;
export function isNigerianStockMarket(market: HomeCategoryMarket): boolean {
  const query = market.resolutionRule?.query ?? {};
  const host = [query.host, query.sourceUrl, query.url].map((value) => String(value ?? "").toLowerCase()).join(" ");
  if (host.includes("ngxgroup.com")) return true;
  return NGX_WORDS.test(wordingOf(market));
}

/**
 * African stocks (owner, 27 Dec 2026; the tab was "Nigerian stocks"): the NGX markets above, the NGX index markets the
 * bot reads from NGN Market, and other African exchanges' indices and shares read from Mansa Markets (Johannesburg,
 * Nairobi, Ghana, Egypt, the BRVM).
 */
export function isAfricanStockMarket(market: HomeCategoryMarket): boolean {
  const source = sourceOf(market);
  return source === "ngnmarket" || source === "mansa" || isNigerianStockMarket(market);
}

/**
 * Fuel: pump prices. US petrol (FRED's GASREGW) for now; Lagos, Nairobi and other African fuel prices join once their
 * paid data is in. No tab of its own since 27 Dec 2026 (owner): these markets show under RWA > Commodities.
 */
const FUEL_SERIES = new Set(["gasregw", "dgasusgulf", "gasdesw"]);
export function isFuelMarket(market: HomeCategoryMarket): boolean {
  if (FUEL_SERIES.has(queryText(market, "seriesId"))) return true;
  return market.category === "RWA" && /\b(petrol|gasoline|diesel|pump price)\b/.test(wordingOf(market));
}

/**
 * Commodities (owner, 22 Dec 2026): gold (PAXG, Tether Gold), silver (Kinesis KAG) and crude oil (WTI and Brent on
 * FRED), and since 27 Dec 2026 the fuel (pump price) markets too. DeFiLlama's total RWA value and Ondo moved to Yield.
 */
const OIL_SERIES = new Set(["dcoilwtico", "dcoilbrenteu"]);
function isCommodityMarket(market: HomeCategoryMarket): boolean {
  if (OIL_SERIES.has(queryText(market, "seriesId"))) return true;
  if (sourceOf(market) === "defillama" && metricOf(market) === "price") return true;
  if (sourceOf(market) === "coingecko" && ["pax-gold", "tether-gold", "kinesis-silver"].includes(queryText(market, "coinId"))) return true;
  if (sourceOf(market) === "coinmarketcap-rwa") return CMC_COMMODITY_SLUGS.has(queryText(market, "rwaSlug"));
  return !isFuelMarket(market) && !isYieldMarket(market) && /\b(gold|paxg|xaut|silver|kag|crude|oil|wti|brent)\b/.test(wordingOf(market));
}

/**
 * Yield (owner, 22 Dec 2026): tokenised treasury funds (BlackRock BUIDL, Franklin BENJI, Ondo USDY and OUSG, Circle
 * USYC), DeFiLlama's total RWA value and Ondo's treasuries, and savings and staking rates (DeFiLlama yields: Aave
 * USDC, Sky savings, Ethena sUSDe, Lido staking).
 */
const YIELD_WORDS = /\b(buidl|benji|usdy|usyc|ousg|ondo|savings rate|staking rate|susde|susds)\b/;
function isYieldMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "rwapipe") return true;
  if (sourceOf(market) === "coinmarketcap-rwa" && (queryText(market, "cmcSlug") || queryText(market, "cmcCategory"))) return true;
  if (sourceOf(market) === "defillama" && metricOf(market) !== "price") return true;
  return YIELD_WORDS.test(wordingOf(market));
}

/**
 * Wealth (owner, 22 Dec 2026): weekly "Will X be worth more than $N billion?" markets, settled by validators from Forbes
 * Real-Time Billionaires, with each week's line set by the Support admin.
 */
export function isWealthMarket(market: HomeCategoryMarket): boolean {
  if (queryText(market, "person") && /forbes\.com/.test(queryText(market, "officialUrl"))) return true;
  return market.category === "RWA" && /\bworth more than\b/.test(wordingOf(market)) && /\bforbes\b/.test(wordingOf(market));
}

/** CoinMarketCap's crypto market figures (Fear and Greed, Altcoin Season, Bitcoin's share and the rest). */
export const isCmcCryptoMarket = (market: HomeCategoryMarket) => market.category === "Digital Assets" && sourceOf(market) === "coinmarketcap";

/**
 * Real estate (owner, 29 Dec 2026): US home prices (the Case-Shiller national index), housing starts and new home
 * sales, read from FRED on the Census Bureau's and S&P's release dates. The RWA tab for property: tokenised property
 * was too thin a market to settle on (one token made up half of it).
 */
const REAL_ESTATE_SERIES = new Set(["csushpinsa", "houst", "hsn1f"]);
export function isRealEstateMarket(market: HomeCategoryMarket): boolean {
  if (REAL_ESTATE_SERIES.has(queryText(market, "seriesId"))) return true;
  return market.category === "RWA" && /\b(home prices|house prices|housing starts|new home sales|case-shiller|real estate)\b/.test(wordingOf(market));
}

/**
 * FX rate (owner, 22 Dec 2026): exchange-rate markets, such as the dollar against the naira, cedi, shilling or rand
 * (ExchangeRate-API). Their range sets are under Crypto > Range with every other range set (owner, 29 Dec 2026).
 */
export function isFxRateMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "exchangerate") return true;
  return market.category === "Economics" && /\b(exchange rate|fx rate|one us dollar buy|1 usd buy)\b/.test(wordingOf(market));
}

/**
 * Economics tabs (owner, 22 Dec 2026). Exchange-rate markets are under FX rate.
 * Inflation: US CPI and producer prices (BLS, and from 28 Dec 2026 FRED), US inflation expectations (FRED), and
 * Nigeria, Ghana, Kenya and South Africa (statistics offices, IMF, World Bank).
 */
const INFLATION_SERIES = new Set(["cuur0000sa0", "cuur0000sa0l1e", "wpsfd4", "cpiaucns", "cpilfens", "cpiaucsl", "cpilfesl", "ppifis", "t10yie", "t5yie"]);
const INFLATION_INDICATORS = new Set(["pcpipch", "fp.cpi.totl.zg"]);
function isInflationMarket(market: HomeCategoryMarket): boolean {
  if (INFLATION_SERIES.has(queryText(market, "seriesId")) || INFLATION_INDICATORS.has(queryText(market, "indicator"))) return true;
  return /\b(inflation|cpi|consumer prices|producer prices)\b/.test(wordingOf(market));
}

/**
 * Growth (owner, 22 Dec 2026): US GDP (FRED, advance estimate) and the IMF's growth outlooks for Nigeria, Ghana, Kenya
 * and South Africa. From 28 Dec 2026 also the Weekly Economic Index, US retail sales and factory output (FRED), and
 * Nigeria and South Africa GDP (validators).
 */
const GROWTH_SERIES = new Set(["a191rl1q225sbea", "wei", "rsafs", "indpro", "gdpnow"]);
function isGrowthMarket(market: HomeCategoryMarket): boolean {
  if (GROWTH_SERIES.has(queryText(market, "seriesId")) || queryText(market, "indicator") === "ngdp_rpch") return true;
  return /\b(gdp|economic growth|growth outlook|economy grow|weekly economic index|retail sales|industrial (production|output)|factory output|financial stress)\b/.test(wordingOf(market));
}

/**
 * Interest rate: the Fed's rate (international) and central bank policy rates such as the CBN's (local). From
 * 28 Dec 2026 also the ECB, the Bank of England, Kenya and Ghana (validators), SOFR and the US 30-year mortgage rate.
 */
const RATE_SERIES = new Set(["dfedtaru", "dfedtarl", "dff", "sofr", "mortgage30us", "ecbdfr"]);
function isInterestRateMarket(market: HomeCategoryMarket): boolean {
  if (RATE_SERIES.has(queryText(market, "seriesId"))) return true;
  if (isTreasuryMarket(market) || sourceOf(market) === "exchangerate") return false;
  return /\b(interest rates?|policy rate|monetary policy|fed funds|federal funds|mpc|mpr|rate (cut|hike)|deposit facility rate|bank rate|central bank rate|mortgage rate|sofr|overnight lending rate)\b/.test(wordingOf(market));
}

/**
 * Treasury: US Treasury yields (3-month, 2-, 5-, 10- and 30-year, and the 10-year minus 2-year gap, FRED), and Kenya's
 * and Nigeria's Treasury bill auctions (validators, 28 Dec 2026).
 */
const TREASURY_SERIES = new Set(["dgs1mo", "dgs3mo", "dgs6mo", "dgs1", "dgs2", "dgs5", "dgs10", "dgs30", "t10y2y"]);
function isTreasuryMarket(market: HomeCategoryMarket): boolean {
  if (TREASURY_SERIES.has(queryText(market, "seriesId"))) return true;
  return /\b(treasury yield|treasury bill|t-bill|bond yield|yield gap)/.test(wordingOf(market));
}

/**
 * Unemployment: the US unemployment rate and payrolls (BLS, and from 28 Dec 2026 FRED), weekly jobless claims and job
 * openings (FRED), South Africa's labour force survey (validators), and any other unemployment or jobs market.
 */
const UNEMPLOYMENT_SERIES = new Set(["lns14000000", "ces0000000001", "unrate", "payems", "icsa", "ccsa", "jtsjol"]);
function isUnemploymentMarket(market: HomeCategoryMarket): boolean {
  if (UNEMPLOYMENT_SERIES.has(queryText(market, "seriesId"))) return true;
  return /\b(unemployment|payrolls|jobless claims|job openings|add more than [\d,.]+ thousand jobs)\b/.test(wordingOf(market));
}

/**
 * Weather tabs (owner, 22 Dec 2026). Open-Meteo temperature markets are Temperature and its sea-wave markets
 * (wave_height) are Wave (the tab was Wind; owner, 22 Dec 2026); USGS earthquakes are Earthquake (the Fire tab
 * was removed with the fire markets, 29 Dec 2026). Climate gave way to Rain, Air and River (owner, 28 Dec 2026): rain (precipitation),
 * air quality (PM2.5) and river flow (river_discharge) each have their own tab.
 */
type WeatherKind = "temperature" | "rain" | "air" | "river" | "earthquake" | "wave";
function weatherKindOf(market: HomeCategoryMarket): WeatherKind | null {
  if (market.category !== "Regional") return null;
  const source = sourceOf(market);
  const kind = queryText(market, "kind");
  if (source === "usgs") return "earthquake";
  if (source !== "open-meteo") return null;
  const wording = wordingOf(market);
  if (kind.startsWith("temperature") || /\b(temperature|hotter|colder|heat)\b/.test(wording) && !kind) return "temperature";
  if (kind.startsWith("wave") || /\bwaves?\b/.test(wording) && !kind) return "wave";
  if (kind.startsWith("river") || /\b(river|discharge)\b/.test(wording) && !kind) return "river";
  if (kind.startsWith("pm") || kind.includes("air") || /\b(pm2\.5|pm10|air quality)\b/.test(wording) && !kind) return "air";
  // Rain (precipitation) and any other Open-Meteo market without a tab of its own.
  return "rain";
}
const isWeatherMarket = (market: HomeCategoryMarket) => weatherKindOf(market) !== null;

/**
 * Soccer competitions (owner, 24 Dec 2026): Sports > Soccer has a tab for each competition with live markets, in this
 * order. A match market carries its competition's name (query.competition) and, from Highlightly, its key
 * (query.competitionKey); a market with neither goes under Other.
 */
export const SOCCER_COMPETITIONS: ReadonlyArray<{ key: string; label: string; pattern: RegExp }> = [
  { key: "premier-league", label: "Premier League", pattern: /^(english )?premier league$/ },
  { key: "champions-league", label: "Champions League", pattern: /^(uefa )?champions league$/ },
  { key: "europa", label: "Europa League", pattern: /^(uefa )?europa league$/ },
  { key: "conference", label: "Conference League", pattern: /^(uefa )?(europa )?conference league$/ },
  { key: "fa-cup", label: "FA Cup", pattern: /^(the |england )?fa cup$/ },
  { key: "la-liga", label: "La Liga", pattern: /^(primera division|la ?liga|laliga)$/ },
  { key: "serie-a", label: "Serie A", pattern: /^serie a$/ },
  { key: "bundesliga", label: "Bundesliga", pattern: /^bundesliga$/ },
  { key: "ligue-1", label: "Ligue 1", pattern: /^ligue 1$/ },
  { key: "eredivisie", label: "Eredivisie", pattern: /^eredivisie$/ },
  { key: "primeira-liga", label: "Primeira Liga", pattern: /^primeira liga$/ },
  { key: "brasileirao", label: "Brasileirão", pattern: /^campeonato brasileiro|^brasileir/ },
  { key: "npfl", label: "NPFL", pattern: /^(npfl|nigeria premier football league|nigeria professional football league)$/ },
  { key: "caf-cl", label: "CAF Champions League", pattern: /^caf champions league$/ },
  { key: "world-cup", label: "World Cup", pattern: /world cup$/ },
  { key: "euros", label: "Euros", pattern: /^(uefa )?european championship$|^euro \d{4}$/ },
];
const OTHER_SOCCER = { key: "other", label: "Other" } as const;

/** Pure: the key of a soccer market's competition (see SOCCER_COMPETITIONS), or "other". */
export function soccerCompetitionOf(market: HomeCategoryMarket): string {
  const key = queryText(market, "competitionKey");
  if (key && SOCCER_COMPETITIONS.some((item) => item.key === key)) return key;
  const name = queryText(market, "competition").replace(/\s+/g, " ").trim();
  return SOCCER_COMPETITIONS.find((item) => item.pattern.test(name))?.key ?? OTHER_SOCCER.key;
}

/** Pure: the Soccer competition tabs for these markets, in SOCCER_COMPETITIONS order, only those with a market. */
export function soccerCompetitionTabs(markets: readonly HomeCategoryMarket[]): HomeSubcategory[] {
  const present = new Set(markets.map(soccerCompetitionOf));
  return [...SOCCER_COMPETITIONS, OTHER_SOCCER]
    .filter((item) => present.has(item.key))
    .map((item) => ({ key: item.key, label: item.label, matches: (market: HomeCategoryMarket) => soccerCompetitionOf(market) === item.key }));
}

/** A Culture tab (owner, 28 Dec 2026). */
function cultureTab(key: CultureTab, label: string, soon?: string): HomeSubcategory {
  return { key, label, ...(soon ? { soon } : {}), matches: (market) => cultureTabOf(market as Parameters<typeof cultureTabOf>[0]) === key };
}

/** A Sports tab: one game, with its picture in public/sports (Microsoft Fluent Emoji, MIT). */
function sportTab(key: string, label: string, sport: SportKey): HomeSubcategory {
  return { key, label, icon: `/sports/${key}.webp`, matches: (market) => sportOf(market as Parameters<typeof sportOf>[0]) === sport };
}

export const HOME_CATEGORIES: readonly HomeCategory[] = [
  { key: "crypto", label: "Crypto", matches: (market) => market.category === "Digital Assets", subcategories: [
    { key: "quick-rounds", label: "Quick Rounds", view: "quick-rounds" },
    // "Range Markets" became "Range" (owner, 22 Dec 2026). Every range set is here, whatever its asset, exchange rates
    // included (owner, 29 Dec 2026).
    { key: "range", label: "Range", view: "range" },
    // Regional tokens (WKC, GTAN, TAT, SHALOM, WNT and the rest): 24-hour markets (owner, 22 Dec 2026).
    // CoinMarketCap market figures (owner, 28 Dec 2026): daily ones here, weekly ones under 7 days.
    { key: "24h", label: "24 hours", matches: (market) => isCmcCryptoMarket(market) ? queryText(market, "span") === "day"
      : !isRange(market) && !isNftMarket(market) && !isAssetChainTabMarket(market) && isCurrentTokenMarket(market)
      && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "regional" },
    // Stablecoins: 7-day markets (owner, 22 Dec 2026).
    { key: "7d", label: "7 days", matches: (market) => isCmcCryptoMarket(market) ? queryText(market, "span") === "week"
      : !isRange(market) && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "stablecoin" },
    // AssetClaw's Genesis NFT sales. SHALOM and WNT are under 24 hours; the Pulse and whale trades under Asset Chain.
    { key: "nft", label: "NFT", matches: (market) => !isCmcCryptoMarket(market) && isNftTabMarket(market) },
    { key: "asset-chain", label: "Asset Chain", matches: (market) => !isCmcCryptoMarket(market) && isAssetChainTabMarket(market) },
  ] },
  { key: "sports", label: "Sports", matches: (market) => market.category === "Sports", subcategories: [
    sportTab("soccer", "Soccer", "football"),
    sportTab("basketball", "Basketball", "basketball"),
    sportTab("nfl", "NFL", "american-football"),
    sportTab("hockey", "Hockey", "hockey"),
    sportTab("ufc", "UFC", "mma"),
    sportTab("tennis", "Tennis", "tennis"),
  ] },
  // RWA (owner, 22 Dec 2026): Stock, Commodities, Yield and Wealth; Real estate from 29 Dec 2026, when Fintech (the
  // AfriFlux stablecoin app markets) left. AfriFlux markets still waiting for a result show on Discover's other side.
  { key: "rwa", label: "RWA", matches: (market) => market.category === "RWA" || isVixMarket(market) || isAfricanStockMarket(market), subcategories: [
    { key: "stock", label: "Stock", matches: (market) => (market.category === "RWA" && isStockMarket(market) && !isAfricanStockMarket(market)) || isVixMarket(market) },
    // African stocks (owner, 27 Dec 2026; "Nigerian stocks" from 22 Dec), right after Stock: NGX indices and shares,
    // and the other African exchanges.
    { key: "african-stocks", label: "African stocks", matches: isAfricanStockMarket },
    // Commodities also holds the fuel markets (owner, 27 Dec 2026: the Fuel tab is gone).
    { key: "commodities", label: "Commodities", matches: (market) => market.category === "RWA" && (isCommodityMarket(market) || isFuelMarket(market)) && !isWealthMarket(market) && !isAfricanStockMarket(market) },
    { key: "yield", label: "Yield", matches: (market) => market.category === "RWA" && isYieldMarket(market) && !isRealEstateMarket(market) },
    { key: "real-estate", label: "Real estate", matches: (market) => market.category === "RWA" && isRealEstateMarket(market) },
    { key: "wealth", label: "Wealth", matches: (market) => market.category === "RWA" && isWealthMarket(market) },
  ] },
  // Economics (owner, 22 Dec 2026): Inflation, Interest rate, FX rate (third), Treasury and Unemployment. Inflation and
  // interest rates cover both the US (international) and African countries (local).
  { key: "economics", label: "Economics", matches: (market) => market.category === "Economics" && !isVixMarket(market) && !isNigerianStockMarket(market), subcategories: [
    { key: "inflation", label: "Inflation", matches: isInflationMarket },
    { key: "interest-rate", label: "Interest rate", matches: isInterestRateMarket },
    { key: FX_RATE_SUBCATEGORY_KEY, label: "FX rate", matches: isFxRateMarket },
    { key: "treasury", label: "Treasury", matches: isTreasuryMarket },
    { key: "unemployment", label: "Unemployment", matches: isUnemploymentMarket },
    // Growth (owner, 22 Dec 2026): US GDP and the IMF growth outlooks, so no Economics market shows only under All.
    { key: "growth", label: "Growth", matches: isGrowthMarket },
  ] },
  // Culture is African culture (owner, 28 Dec 2026): Music, Awards, Nollywood & TV, Reality TV (Soon until BBNaija's
  // next season) and Football stars. Daily Wikipedia head-to-heads, and validator-decided award winners.
  { key: "culture", label: "Culture", matches: (market) => isRegionalGroup(market, "culture"), subcategories: [
    cultureTab("music", "Music"),
    cultureTab("awards", "Awards"),
    cultureTab("screen", "Nollywood & TV"),
    cultureTab("reality", "Reality TV", "BBNaija and Big Brother Mzansi markets open when their next seasons start."),
    cultureTab("football", "Football stars"),
  ] },
  // Weather (owner, 22 Dec 2026; Rain, Air and River replace Climate, 28 Dec 2026). Weather now also holds the
  // air, sea, river and earthquake markets, which had no Home category before.
  { key: "weather", label: "Weather", matches: isWeatherMarket, subcategories: [
    { key: "temperature", label: "Temperature", matches: (market) => weatherKindOf(market) === "temperature" },
    { key: "rain", label: "Rain", matches: (market) => weatherKindOf(market) === "rain" },
    { key: "air", label: "Air", matches: (market) => weatherKindOf(market) === "air" },
    { key: "river", label: "River", matches: (market) => weatherKindOf(market) === "river" },
    { key: "earthquake", label: "Earthquake", matches: (market) => weatherKindOf(market) === "earthquake" },
    { key: "wave", label: "Wave", matches: (market) => weatherKindOf(market) === "wave" },
  ] },
  // Community: markets people proposed, decided by validators or carrying the proposer's picture, in any category.
  { key: "community", label: "Community", matches: (market) => isCommunityMarket(market as Parameters<typeof isCommunityMarket>[0]), subcategories: [] },
];

/**
 * The subcategory picked when a category is tapped (no All tab, owner 22 Dec 2026): given the live markets, the first
 * tab that has something to show (a view tab such as Quick Rounds always does), so Economics opens on FX rate while
 * Inflation is empty; otherwise its first tab, or none when it has no tabs.
 */
export function defaultSubcategoryKey(key: HomeCategory["key"], markets?: readonly HomeCategoryMarket[]): string | null {
  const category = HOME_CATEGORIES.find((item) => item.key === key);
  if (!category) return null;
  const withMarkets = markets
    ? category.subcategories.find((sub) => sub.view || marketsInHomeCategory(markets, category.key, sub.key).length > 0)
    : undefined;
  return (withMarkets ?? category.subcategories[0])?.key ?? null;
}

/** Pure: the markets a category (and, if given, one of its filtering subcategories) shows, in the order given. */
export function marketsInHomeCategory<T extends HomeCategoryMarket>(markets: readonly T[], key: HomeCategory["key"], subKey?: string | null): T[] {
  const category = HOME_CATEGORIES.find((item) => item.key === key) ?? HOME_CATEGORIES[0];
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) : undefined;
  return markets.filter((market) => category.matches(market) && (!sub?.matches || sub.matches(market)));
}

/**
 * Older markets (owner, 22 Dec 2026): live markets of a kind Home's tabs no longer carry, such as the earlier Bitcoin,
 * Ethereum, Solana and gold price markets. No new ones of these are made; until they settle they show only on
 * Discover's other side. Pure: true when the market's categories all have tabs and none of those tabs covers it.
 * Range sets have their own Range place, and a category without tabs (Community) shows
 * everything it matches.
 */
export function isOlderMarket(market: HomeCategoryMarket): boolean {
  if (isRange(market)) return false;
  const categories = HOME_CATEGORIES.filter((category) => category.matches(market));
  return categories.length > 0 && categories.every((category) =>
    category.subcategories.some((sub) => sub.matches) && !category.subcategories.some((sub) => sub.matches?.(market)));
}

/**
 * Where Home's "All markets" opens: Crypto's first tab (Quick Rounds), or the Crypto view an old Markets link asked for (?sub=quick-rounds
 * or ?sub=range, see utils/legacyMarketsRoutes). Pure, so it is easy to test.
 */
export function homeStartFromSearch(search: string): { categoryKey: HomeCategory["key"]; subKey: string | null; fromLink: boolean } {
  const crypto = HOME_CATEGORIES[0];
  const wanted = new URLSearchParams(search).get("sub");
  const sub = wanted ? crypto.subcategories.find((item) => item.key === wanted && item.view) : undefined;
  return { categoryKey: crypto.key, subKey: sub ? sub.key : defaultSubcategoryKey(crypto.key), fromLink: Boolean(sub) };
}
