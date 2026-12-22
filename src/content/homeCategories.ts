/**
 * The category row under Home's "All markets" (owner, 22 Dec 2026): Crypto, Sports, RWA, Economics, Culture, Weather
 * and Community, in that order, on one line that scrolls sideways. Live left this row the same day for the top row's
 * Live tab. A tap shows that category's live markets below. A category's subcategories show as a second row once it is picked; an empty list shows none.
 * Crypto (owner, 22 Dec 2026): Quick Rounds, Range, 24 hours, 7 days and NFT, then Top coins. A 15-minute tab was dropped
 * the same day: Zcash, HYPE and XRP joined the 5-minute Quick Rounds instead.
 * Sports (owner, 22 Dec 2026): Soccer, Basketball, NFL, Hockey, UFC and Tennis, each with its own picture.
 * RWA (owner, 22 Dec 2026): Stock, Commodities, Fintech, Yield and Wealth. Economics: Inflation, Interest rate, FX rate,
 * Treasury and Unemployment.
 * No "All" tab (owner, 22 Dec 2026): people pick a subcategory directly, and a category opens on its first tab.
 */
import { isCommunityMarket } from "../utils/communityMarket";
import { digitalAssetGroupOf, regionalGroupOf, sportOf, type SportKey } from "../utils/marketGroups";

export type HomeCategoryMarket = {
  question: string;
  description?: string | null;
  category: string;
  closesAt?: string;
  sport?: string | null;
  resolutionRule?: { sourceId?: string | null; metric?: string | null; query?: Record<string, unknown> | null } | null;
};

/**
 * A subcategory either filters the live markets (`matches`) or shows a section of its own as it is on the Markets
 * page (`view`: Quick Rounds or the range markets).
 */
export type HomeSubcategory =
  | { key: string; label: string; icon?: string; matches: (market: HomeCategoryMarket) => boolean; view?: undefined }
  | { key: string; label: string; icon?: string; view: "quick-rounds" | "range"; matches?: undefined };

/** Economics > FX rate: its markets, then the FX range sets (Home shows those below the cards). */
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
const STOCK_WORDS = /\b(nvidia|nvda|apple|aapl|tesla|tsla|spacex|spcx|s&p 500|spy|nasdaq|qqq|anthropic)/;
function isStockMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "coingecko" && queryText(market, "coinId").includes("xstock")) return true;
  if (sourceOf(market) === "coinmarketcap-rwa" && queryText(market, "rwaSlug")) return true;
  return !isYieldMarket(market) && STOCK_WORDS.test(wordingOf(market));
}

/** Commodities: tokenised gold (PAXG) and DeFiLlama's RWA markets. Fuel and other commodities join when their data is in. */
function isCommodityMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "defillama") return true;
  return /\b(gold|paxg|xaut|silver)\b/.test(wordingOf(market));
}

/** Yield: tokenised treasury funds: BlackRock BUIDL, Franklin BENJI, Ondo USDY and OUSG, Circle USYC. */
const YIELD_WORDS = /\b(buidl|benji|usdy|usyc|ousg)\b/;
function isYieldMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "rwapipe") return true;
  if (sourceOf(market) === "coinmarketcap-rwa" && queryText(market, "cmcSlug")) return true;
  return YIELD_WORDS.test(wordingOf(market));
}

/** Fintech: the stablecoin app markets (AfriFlux: money flowing into apps such as Spenda and Grey). */
const isStablecoinAppMarket = (market: HomeCategoryMarket) => sourceOf(market) === "afriflux";

/**
 * FX rate (owner, 22 Dec 2026): exchange-rate markets, such as the dollar against the naira, cedi, shilling or rand
 * (ExchangeRate-API). Their range sets show under Economics > FX rate too, not under Crypto > Range.
 */
export function isFxRateMarket(market: HomeCategoryMarket): boolean {
  if (sourceOf(market) === "exchangerate") return true;
  return market.category === "Economics" && /\b(exchange rate|fx rate|one us dollar buy|1 usd buy)\b/.test(wordingOf(market));
}

/**
 * Top coins (22 Dec 2026): Bitcoin, Ethereum, Solana, gold and the other big coins. With the All tab gone they had no
 * tab of their own; these are the Crypto markets the other tabs leave out.
 */
function isTopCoinMarket(market: HomeCategoryMarket): boolean {
  return !isRange(market) && !isNftMarket(market) && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "major";
}

/**
 * Economics tabs (owner, 22 Dec 2026). Exchange-rate markets are under FX rate.
 * Inflation: US CPI and producer prices (BLS), and Nigeria, Ghana, Kenya and South Africa (IMF, World Bank).
 */
const INFLATION_SERIES = new Set(["cuur0000sa0", "cuur0000sa0l1e", "wpsfd4"]);
const INFLATION_INDICATORS = new Set(["pcpipch", "fp.cpi.totl.zg"]);
function isInflationMarket(market: HomeCategoryMarket): boolean {
  if (INFLATION_SERIES.has(queryText(market, "seriesId")) || INFLATION_INDICATORS.has(queryText(market, "indicator"))) return true;
  return /\b(inflation|cpi|consumer prices|producer prices)\b/.test(wordingOf(market));
}

/** Interest rate: the Fed's rate (international) and central bank policy rates such as the CBN's (local). */
const RATE_SERIES = new Set(["dfedtaru", "dfedtarl", "dff"]);
function isInterestRateMarket(market: HomeCategoryMarket): boolean {
  if (RATE_SERIES.has(queryText(market, "seriesId"))) return true;
  if (isTreasuryMarket(market) || sourceOf(market) === "exchangerate") return false;
  return /\b(interest rates?|policy rate|monetary policy|fed funds|federal funds|mpc|mpr|rate (cut|hike))\b/.test(wordingOf(market));
}

/** Treasury: US Treasury yields (2-year and 10-year, FRED). */
const TREASURY_SERIES = new Set(["dgs1mo", "dgs3mo", "dgs6mo", "dgs1", "dgs2", "dgs5", "dgs10", "dgs30"]);
function isTreasuryMarket(market: HomeCategoryMarket): boolean {
  if (TREASURY_SERIES.has(queryText(market, "seriesId"))) return true;
  return /\b(treasury yield|treasury bill|t-bill|bond yield)/.test(wordingOf(market));
}

/** Unemployment: the US unemployment rate (BLS) and any other unemployment market. */
function isUnemploymentMarket(market: HomeCategoryMarket): boolean {
  if (queryText(market, "seriesId") === "lns14000000") return true;
  return /\bunemployment\b/.test(wordingOf(market));
}

/**
 * Weather tabs (owner, 22 Dec 2026). Open-Meteo temperature markets are Temperature and its wind markets Wind;
 * rain, air quality, sea waves, rivers and wildfires (NASA FIRMS) are Climate; USGS earthquakes are Earthquake.
 */
type WeatherKind = "temperature" | "climate" | "earthquake" | "wind";
function weatherKindOf(market: HomeCategoryMarket): WeatherKind | null {
  if (market.category !== "Regional") return null;
  const source = sourceOf(market);
  const kind = queryText(market, "kind");
  if (source === "usgs") return "earthquake";
  if (source === "nasa-firms") return "climate";
  if (source !== "open-meteo") return null;
  if (kind.startsWith("temperature") || /\b(temperature|hotter|colder|heat)\b/.test(wordingOf(market)) && !kind) return "temperature";
  if (kind.startsWith("wind") || kind.startsWith("gust")) return "wind";
  return "climate";
}
const isWeatherMarket = (market: HomeCategoryMarket) => weatherKindOf(market) !== null;

/** A Sports tab: one game, with its picture in public/sports (Microsoft Fluent Emoji, MIT). */
function sportTab(key: string, label: string, sport: SportKey): HomeSubcategory {
  return { key, label, icon: `/sports/${key}.webp`, matches: (market) => sportOf(market as Parameters<typeof sportOf>[0]) === sport };
}

/**
 * Tabs the owner named before saying which markets go under each (22 Dec 2026): they show no markets yet. Give a tab
 * its own `matches` once the owner says what belongs there.
 */
function placeholderTabs(tabs: ReadonlyArray<readonly [string, string]>): HomeSubcategory[] {
  return tabs.map(([key, label]) => ({ key, label, matches: () => false }));
}

export const HOME_CATEGORIES: readonly HomeCategory[] = [
  { key: "crypto", label: "Crypto", matches: (market) => market.category === "Digital Assets", subcategories: [
    { key: "quick-rounds", label: "Quick Rounds", view: "quick-rounds" },
    // "Range Markets" became "Range" (owner, 22 Dec 2026). FX range sets show under Economics > FX rate instead.
    { key: "range", label: "Range", view: "range" },
    // Regional tokens (WKC, GTAN, TAT, SHALOM, WNT and the rest): 24-hour markets (owner, 22 Dec 2026).
    { key: "24h", label: "24 hours", matches: (market) => !isRange(market) && !isNftMarket(market) && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "regional" },
    // Stablecoins: 7-day markets (owner, 22 Dec 2026).
    { key: "7d", label: "7 days", matches: (market) => !isRange(market)
      && digitalAssetGroupOf(market as Parameters<typeof digitalAssetGroupOf>[0]) === "stablecoin" },
    // AssetClaw's own markets: Genesis NFTs, the Pulse and whale trades. SHALOM and WNT are under 24 hours.
    { key: "nft", label: "NFT", matches: (market) => isNftMarket(market) },
    { key: "top-coins", label: "Top coins", matches: isTopCoinMarket },
  ] },
  { key: "sports", label: "Sports", matches: (market) => market.category === "Sports", subcategories: [
    sportTab("soccer", "Soccer", "football"),
    sportTab("basketball", "Basketball", "basketball"),
    sportTab("nfl", "NFL", "american-football"),
    sportTab("hockey", "Hockey", "hockey"),
    sportTab("ufc", "UFC", "mma"),
    sportTab("tennis", "Tennis", "tennis"),
  ] },
  // RWA (owner, 22 Dec 2026): Stock, Commodities, Fintech, Yield and Wealth. Fintech holds the stablecoin
  // app markets (AfriFlux), which are Regional markets, so RWA takes them in too.
  { key: "rwa", label: "RWA", matches: (market) => market.category === "RWA" || isStablecoinAppMarket(market), subcategories: [
    { key: "stock", label: "Stock", matches: (market) => market.category === "RWA" && isStockMarket(market) },
    { key: "commodities", label: "Commodities", matches: (market) => market.category === "RWA" && isCommodityMarket(market) },
    { key: "fintech", label: "Fintech", matches: isStablecoinAppMarket },
    { key: "yield", label: "Yield", matches: (market) => market.category === "RWA" && isYieldMarket(market) },
    // Wealth: the owner will say what goes here.
    ...placeholderTabs([["wealth", "Wealth"]]),
  ] },
  // Economics (owner, 22 Dec 2026): Inflation, Interest rate, FX rate (third), Treasury and Unemployment. Inflation and
  // interest rates cover both the US (international) and African countries (local).
  { key: "economics", label: "Economics", matches: (market) => market.category === "Economics", subcategories: [
    { key: "inflation", label: "Inflation", matches: isInflationMarket },
    { key: "interest-rate", label: "Interest rate", matches: isInterestRateMarket },
    { key: FX_RATE_SUBCATEGORY_KEY, label: "FX rate", matches: isFxRateMarket },
    { key: "treasury", label: "Treasury", matches: isTreasuryMarket },
    { key: "unemployment", label: "Unemployment", matches: isUnemploymentMarket },
  ] },
  // Culture: Wikipedia page-view markets.
  { key: "culture", label: "Culture", matches: (market) => isRegionalGroup(market, "culture"), subcategories: [] },
  // Weather (owner, 22 Dec 2026): Temperature, Climate, Earthquake and Wind. Weather now also holds the
  // air, sea, river, wildfire and earthquake markets, which had no Home category before.
  { key: "weather", label: "Weather", matches: isWeatherMarket, subcategories: [
    { key: "temperature", label: "Temperature", matches: (market) => weatherKindOf(market) === "temperature" },
    { key: "climate", label: "Climate", matches: (market) => weatherKindOf(market) === "climate" },
    { key: "earthquake", label: "Earthquake", matches: (market) => weatherKindOf(market) === "earthquake" },
    { key: "wind", label: "Wind", matches: (market) => weatherKindOf(market) === "wind" },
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

/**
 * "Other" (22 Dec 2026): with the All tab gone, a live market that none of its category's tabs covers (a VIX market
 * under Economics, say) would have nowhere to show. This tab appears only while such markets exist, so it is
 * normally hidden.
 */
export const OTHER_SUBCATEGORY_KEY = "other";
const coveredByATab = (category: HomeCategory, market: HomeCategoryMarket) =>
  category.subcategories.some((sub) => sub.matches?.(market));
const hasFilteringTabs = (category: HomeCategory) => category.subcategories.some((sub) => sub.matches);

/** Pure: the markets a category (and, if given, one of its filtering subcategories) shows, in the order given. */
export function marketsInHomeCategory<T extends HomeCategoryMarket>(markets: readonly T[], key: HomeCategory["key"], subKey?: string | null): T[] {
  const category = HOME_CATEGORIES.find((item) => item.key === key) ?? HOME_CATEGORIES[0];
  if (subKey === OTHER_SUBCATEGORY_KEY && hasFilteringTabs(category)) {
    return markets.filter((market) => category.matches(market) && !coveredByATab(category, market));
  }
  const sub = subKey ? category.subcategories.find((item) => item.key === subKey) : undefined;
  return markets.filter((market) => category.matches(market) && (!sub?.matches || sub.matches(market)));
}

/** Pure: a category's tabs for these live markets: its own, then "Other" when some market fits none of them. */
export function homeSubcategoriesFor(category: HomeCategory, markets: readonly HomeCategoryMarket[]): HomeSubcategory[] {
  if (marketsInHomeCategory(markets, category.key, OTHER_SUBCATEGORY_KEY).length === 0 || !hasFilteringTabs(category)) return category.subcategories;
  return [...category.subcategories, { key: OTHER_SUBCATEGORY_KEY, label: "Other", matches: (market) => !coveredByATab(category, market) }];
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
