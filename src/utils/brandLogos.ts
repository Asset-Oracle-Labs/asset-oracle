/**
 * Our own circular logos (public/logos/<name>.webp, 256×256, already cut to a circle) for the RWA assets and
 * regional tokens whose provider logos were missing or did not sit well in the round card disc. A market is
 * matched by the data it resolves from (its template's query), never by its wording, so every newly generated
 * market for the same asset picks up the logo automatically. These win over any provider logo.
 */
type LogoQuery = Record<string, unknown> | undefined;
type LogoRule = { sourceId?: string; metric?: string; query?: LogoQuery } | undefined;

export type BrandLogo = { url: string; alt: string };

const logo = (file: string, alt: string): BrandLogo => ({ url: `/logos/${file}.webp`, alt });

const BY_COIN_ID: Record<string, BrandLogo> = {
  "phoenix-token-2": logo("phoenix", "Phoenix Token"),
  "wiki-cat": logo("wikicat", "WikiCat"),
  "ocicat-token": logo("ocicat", "OciCat"),
  "water-rabbit": logo("water-rabbit", "Water Rabbit"),
  "giant-token": logo("giant", "Giant Token"),
  "crepe-2": logo("crepe", "CREPE"),
  tartswap: logo("tartswap", "TartSwap"),
  "pax-gold": logo("paxg", "PAX Gold"),
  // Tokenised stocks priced from CoinGecko (xStocks): the owner's own stock logos, not the provider's.
  "tesla-xstock": logo("tesla", "Tesla"),
  "nvidia-xstock": logo("nvidia", "Nvidia"),
  "apple-xstock": logo("apple", "Apple"),
  "sp500-xstock": logo("spy", "S&P 500"),
  "spacex-xstock": logo("spacex", "SpaceX"),
  // CoinGecko's own id for SpaceX xStock (22 Dec 2026); the singular id above has no price.
  "spacex-xstocks": logo("spacex", "SpaceX"),
};

const BY_TOKEN_SYMBOL: Record<string, BrandLogo> = {
  SHALOM: logo("shalom", "Shalom"),
  WNT: logo("wnt", "Wicrypt"),
  CLAW: logo("assetclaw", "AssetClaw"),
};

/** Lower-case token contract addresses. */
const BY_TOKEN_ADDRESS: Record<string, BrandLogo> = {
  "0xf20f989caf263c513f9183b4fed88f14fc04c8db": logo("shalom", "Shalom"),
  "0xec6943bb984aed25ec96986898721a7f8ab6212e": logo("wnt", "Wicrypt"),
  "0x518673e084a25c0d2a186794f4da0f87543ac0e2": logo("assetclaw", "AssetClaw Genesis 625"),
  "0x45804880de22913dafe09f4980848ece6ecbaf78": logo("paxg", "PAX Gold"),
};

/** CoinMarketCap tokenized-stock slugs. */
const BY_RWA_SLUG: Record<string, BrandLogo> = {
  tesla: logo("tesla", "Tesla"),
  nvidia: logo("nvidia", "Nvidia"),
  apple: logo("apple", "Apple"),
  spacex: logo("spacex", "SpaceX"),
  spy: logo("spy", "S&P 500 ETF"),
};

/** RWA Pipe fund symbols. */
const BY_FUND_SYMBOL: Record<string, BrandLogo> = {
  BUIDL: logo("blackrock", "BlackRock BUIDL"),
  BENJI: logo("benji", "Franklin BENJI"),
  USYC: logo("circle", "Circle USYC"),
  USDY: logo("ondo", "Ondo USDY"),
  OUSG: logo("ondo", "Ondo OUSG"),
  // Drawn badges in the gold-ring style (owner, 29 Dec 2026), not the issuers' own marks.
  WTGXX: logo("wisdomtree-wtgxx", "WisdomTree WTGXX"),
  USTB: logo("superstate-ustb", "Superstate USTB"),
};

/**
 * AfriFlux stablecoin apps (mainnet Regional, 8 Dec 2026): matched by the product name the market settles on
 * (resolutionRule.query.venue). Each is the product's own mark, cut to our 256×256 circle.
 */
const BY_AFRIFLUX_VENUE: Record<string, BrandLogo> = {
  azza: logo("azza", "Azza"),
  busha: logo("busha", "Busha"),
  monica: logo("monica", "Monica"),
  luno: logo("luno", "Luno"),
  roqqu: logo("roqqu", "Roqqu"),
  raenest: logo("raenest", "Raenest"),
  quidax: logo("quidax", "Quidax"),
  spenda: logo("spenda", "Spenda"),
  hyperfx: logo("hyperfx", "HyperFX"),
  flutterwave: logo("flutterwave", "Flutterwave"),
  // Weekly markets (owner, 14 Dec 2026): each app's own mark as AfriFlux shows it, cut to our circle.
  obiex: logo("obiex", "Obiex"),
  greyfinance: logo("greyfinance", "Grey Finance"),
};

/** CoinMarketCap coin slugs. */
const BY_CMC_SLUG: Record<string, BrandLogo> = {
  "blackrock-usd-institutional-digital-liquidity-fund": logo("blackrock", "BlackRock BUIDL"),
  "hashnote-usyc": logo("circle", "Circle USYC"),
  "ondo-us-dollar-yield": logo("ondo", "Ondo USDY"),
  "ondo-short-term-us-government-bond-fund": logo("ondo", "Ondo OUSG"),
};

/** DeFiLlama protocol slugs. */
const BY_PROTOCOL: Record<string, BrandLogo> = {
  "ondo-finance": logo("ondo", "Ondo Finance"),
};

/**
 * RWA > Yield savings and staking rates read from DeFiLlama's yield pools (owner, 28 Dec 2026): each protocol's own
 * mark as DeFiLlama shows it, matched by the pool the market reads.
 */
const BY_DEFILLAMA_POOL: Record<string, BrandLogo> = {
  "aa70268e-4b52-42bf-a116-608b370f9501": logo("aave", "Aave"),
  "d8c4eff5-c8a9-46fc-a888-057c4c668e72": logo("sky", "Sky"),
  "66985a81-9c51-46ca-9977-42b4fe7bc6df": logo("ethena", "Ethena"),
  "747c1d2a-c668-4682-b9f9-296708a3dd90": logo("lido", "Lido"),
};

/**
 * RWA > Commodities fuel markets (owner, 28 Dec 2026): FRED's US pump price series. A drawn fuel-pump badge in the
 * Economics gold-ring style replaced the nozzle photo, which was hard to make out at card size (owner, 29 Dec 2026).
 */
const BY_FRED_SERIES: Record<string, BrandLogo> = {
  GASREGW: logo("fuel-pump", "US petrol price"),
  DGASUSGULF: logo("fuel-pump", "US petrol price"),
  GASDESW: logo("fuel-pump", "US diesel price"),
};

/**
 * RWA > African stocks (owner, 28 Dec 2026): each exchange's own logo. NGX indices read from NGN Market all show the
 * Nigerian Exchange's mark; Mansa Markets indices show their exchange's logo, and a share shows its company's logo.
 */
const NGX_LOGO = logo("ngx", "Nigerian Exchange");
const BY_MANSA_EXCHANGE: Record<string, BrandLogo> = {
  JSE: logo("jse", "Johannesburg Stock Exchange"),
  NSE: logo("nse-kenya", "Nairobi Securities Exchange"),
  GSE: logo("gse", "Ghana Stock Exchange"),
  EGX: logo("egx", "The Egyptian Exchange"),
  BRVM: logo("brvm", "BRVM"),
  NGX: NGX_LOGO,
};
const BY_MANSA_TICKER: Record<string, BrandLogo> = {
  "JSE:MTN": logo("mtn", "MTN Group"),
};

/**
 * CoinMarketCap market-wide crypto markets (owner, 29 Dec 2026): drawn badges in the Economics gold-ring style, matched by
 * the metric the market reads. A market about one coin's rank shows that coin's own logo.
 */
const BY_CMC_METRIC: Record<string, BrandLogo> = {
  fear_greed: logo("fear-greed", "Crypto Fear and Greed Index"),
  btc_dominance: logo("btc-dominance", "Bitcoin's share of the crypto market"),
  altcoin_season: logo("altcoin-season", "Altcoin Season Index"),
  total_market_cap: logo("total-crypto", "Total crypto market value"),
  stablecoin_market_cap: logo("stablecoins", "Stablecoins' total market value"),
  percent_change_7d_lead: logo("sol-vs-eth", "Solana versus Ether"),
};
const BY_CMC_RANK_SLUG: Record<string, BrandLogo> = {
  bnb: logo("bnbchain", "BNB"),
};
/** CoinMarketCap tokenised groups with no single company behind them. */
const BY_CMC_RWA_GROUP: Record<string, BrandLogo> = {
  gold: logo("tokenised-gold", "Tokenised gold"),
  "tokenized treasury bonds (t-bonds)": logo("tokenised-treasuries", "Tokenised Treasury bonds"),
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Asset Chain network markets: activity of tokens on the chain itself (transfers, supply), shown with Asset Chain's logo. */
const ASSET_CHAIN_NETWORK_TOKENS = new Set([
  "0x26e490d30e73c36800788dc6d6315946c4bbea24", // USDT on Asset Chain
]);

export function brandLogoFor(rule: LogoRule): BrandLogo | null {
  const query = rule?.query;
  if (rule?.metric?.trim() === "rwa_total_tvl") return logo("defillama", "DeFiLlama RWA");
  if (!query) return null;
  if (text(rule?.sourceId).toLowerCase() === "assetchain" && ASSET_CHAIN_NETWORK_TOKENS.has(text(query.tokenAddress).toLowerCase())) {
    return logo("assetchain", "Asset Chain");
  }
  const source = text(rule?.sourceId).toLowerCase();
  if (source === "afriflux") {
    return BY_AFRIFLUX_VENUE[text(query.venue).toLowerCase().replace(/[^a-z0-9]/g, "")] ?? null;
  }
  if (source === "ngnmarket") return NGX_LOGO;
  if (source === "coinmarketcap") {
    const metric = text(rule?.metric).toLowerCase();
    if (metric === "cmc_rank") return BY_CMC_RANK_SLUG[text(query.cmcSlug).toLowerCase()] ?? null;
    if (metric === "percent_change_7d_lead" && !(text(query.cmcSlug).toLowerCase() === "solana" && text(query.versusCmcSlug).toLowerCase() === "ethereum")) return null;
    return BY_CMC_METRIC[metric] ?? null;
  }
  if (source === "coinmarketcap-rwa") {
    const group = BY_CMC_RWA_GROUP[text(query.cmcCategory).toLowerCase()] ?? BY_CMC_RWA_GROUP[text(query.rwaSlug).toLowerCase()];
    if (group) return group;
  }
  if (source === "mansa") {
    const exchange = text(query.exchangeCode).toUpperCase();
    const ticker = text(query.ticker).toUpperCase();
    // A share without its own logo yet shows its exchange's.
    return (ticker ? BY_MANSA_TICKER[`${exchange}:${ticker}`] : undefined) ?? BY_MANSA_EXCHANGE[exchange] ?? null;
  }
  const pool = BY_DEFILLAMA_POOL[text(query.poolId).toLowerCase()];
  if (pool) return pool;
  const series = BY_FRED_SERIES[text(query.seriesId).toUpperCase()];
  if (series) return series;
  return (
    BY_FUND_SYMBOL[text(query.fundSymbol).toUpperCase()] ??
    BY_CMC_SLUG[text(query.cmcSlug).toLowerCase()] ??
    BY_RWA_SLUG[text(query.rwaSlug).toLowerCase()] ??
    BY_COIN_ID[text(query.coinId).toLowerCase()] ??
    BY_TOKEN_SYMBOL[text(query.tokenSymbol).toUpperCase()] ??
    BY_TOKEN_ADDRESS[text(query.tokenAddress).toLowerCase()] ??
    BY_PROTOCOL[text(query.protocol).toLowerCase()] ??
    null
  );
}
