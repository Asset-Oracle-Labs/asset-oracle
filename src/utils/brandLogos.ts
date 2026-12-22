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
  if (text(rule?.sourceId).toLowerCase() === "afriflux") {
    return BY_AFRIFLUX_VENUE[text(query.venue).toLowerCase().replace(/[^a-z0-9]/g, "")] ?? null;
  }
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
