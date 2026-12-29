import { formatNumber } from "./intlCache";
import { officialReleaseOf } from "./officialReleases";

/**
 * Card labels for CoinMarketCap, FRED, RWA Pipe and official-release markets (owner, 29 Dec 2026). These cards used
 * to say "Market data" with a "DATA" tag, show FRED's raw series codes (DGS2, T10YIE…) as their name, call weekly and
 * monthly figures a "Daily series", and show "Target · above 0" or "equal to 1" on yes-or-no markets. Matched by the
 * data each market reads, never by its wording. Null for every other market.
 */
export type SourcePanelLabels = {
  tag: string;
  title: string;
  subtitle: string;
  format?: (value: number) => string;
  /** Replaces the big number on markets whose target is only a yes-or-no line (a race, a rank, an official answer). */
  headline?: { label: string; value: string };
  /** Replaces the source name in the panel's corner, like KNBS for Kenya's statistics office. */
  source?: string;
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const percent = (digits: number) => (value: number) => `${formatNumber(value, "en-US", { maximumFractionDigits: digits })}%`;
const plain = (digits: number) => (value: number) => formatNumber(value, "en-US", { maximumFractionDigits: digits });
const whole = (value: number) => formatNumber(Math.round(value), "en-US");
function bigUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  return `$${formatNumber(value, "en-US", { maximumFractionDigits: 0 })}`;
}
const thousands = (value: number) => `${formatNumber(value, "en-US", { maximumFractionDigits: 0 })}K`;

/** CoinMarketCap coin slugs, for the markets about one or two coins. */
const COINS: Record<string, string> = { bitcoin: "Bitcoin", ethereum: "Ether", solana: "Solana", bnb: "BNB", xrp: "XRP" };
/** CoinMarketCap tokenised assets (RWA), by the slug the market reads. */
const RWA_ASSETS: Record<string, string> = {
  tesla: "Tesla", nvidia: "Nvidia", apple: "Apple", spacex: "SpaceX", spy: "S&P 500 ETF", gold: "Gold",
  "micron-technology": "Micron",
};
const name = (map: Record<string, string>, slug: string) =>
  map[slug.toLowerCase()] ?? slug.split("-").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");

/** FRED series the market templates read: plain name, tag, how often it comes out and its unit. */
// The release markets whose line is half a step above the last figure (2.15%) show two decimals, so the card's
// target matches the question (29 Dec 2026: a 2.15% line showed as 2.2%).
const FRED: Record<string, { title: string; tag: string; subtitle: string; format: (value: number) => string }> = {
  DGS3MO: { title: "3-Month Treasury Bill", tag: "YIELD", subtitle: "US Treasury · daily", format: percent(2) },
  DGS2: { title: "2-Year Treasury Yield", tag: "YIELD", subtitle: "US Treasury · daily", format: percent(2) },
  DGS5: { title: "5-Year Treasury Yield", tag: "YIELD", subtitle: "US Treasury · daily", format: percent(2) },
  DGS10: { title: "10-Year Treasury Yield", tag: "YIELD", subtitle: "US Treasury · daily", format: percent(2) },
  DGS30: { title: "30-Year Treasury Yield", tag: "YIELD", subtitle: "US Treasury · daily", format: percent(2) },
  T10Y2Y: { title: "10-Year minus 2-Year Gap", tag: "YIELD GAP", subtitle: "Percentage points · daily", format: (value) => `${value.toFixed(2)} pts` },
  T5YIE: { title: "5-Year Inflation Expectations", tag: "INFLATION", subtitle: "Bond market's view · daily", format: percent(2) },
  T10YIE: { title: "10-Year Inflation Expectations", tag: "INFLATION", subtitle: "Bond market's view · daily", format: percent(2) },
  SOFR: { title: "Overnight Lending Rate (SOFR)", tag: "RATE", subtitle: "New York Fed · daily", format: percent(2) },
  DFEDTARU: { title: "Fed Interest Rate", tag: "RATE", subtitle: "Top of the Fed's target range", format: percent(2) },
  A191RL1Q225SBEA: { title: "US GDP Growth", tag: "GDP", subtitle: "Yearly rate · each quarter", format: percent(1) },
  CPIAUCNS: { title: "US Inflation", tag: "INFLATION", subtitle: "Change from a year earlier · monthly", format: percent(2) },
  CPILFENS: { title: "US Core Inflation", tag: "INFLATION", subtitle: "Without food and energy · monthly", format: percent(2) },
  PPIFIS: { title: "US Producer Prices", tag: "PRICES", subtitle: "Change on the month · monthly", format: percent(2) },
  UNRATE: { title: "US Unemployment Rate", tag: "JOBS", subtitle: "Share of workers · monthly", format: percent(1) },
  PAYEMS: { title: "US Jobs Added", tag: "JOBS", subtitle: "New jobs, in thousands · monthly", format: thousands },
  JTSJOL: { title: "US Job Openings", tag: "JOBS", subtitle: "Open jobs, in thousands · monthly", format: thousands },
  RSAFS: { title: "US Retail Sales", tag: "SPENDING", subtitle: "Change on the month · monthly", format: percent(2) },
  INDPRO: { title: "US Industrial Output", tag: "INDUSTRY", subtitle: "Change on the month · monthly", format: percent(2) },
  ICSA: { title: "New Jobless Claims", tag: "JOBS", subtitle: "First-time claims · weekly", format: whole },
  CCSA: { title: "Continuing Jobless Claims", tag: "JOBS", subtitle: "Ongoing claims · weekly", format: whole },
  WEI: { title: "Weekly Economic Index", tag: "ECONOMY", subtitle: "US growth pace · weekly", format: plain(2) },
  MORTGAGE30US: { title: "30-Year Mortgage Rate", tag: "MORTGAGE", subtitle: "US average · weekly", format: percent(2) },
  MORTGAGE15US: { title: "15-Year Mortgage Rate", tag: "MORTGAGE", subtitle: "US average · weekly", format: percent(2) },
  STLFSI4: { title: "Financial Stress Index", tag: "STRESS", subtitle: "Above 0 means more stress · weekly", format: plain(2) },
  VIXCLS: { title: "VIX Volatility Index", tag: "VOLATILITY", subtitle: "Daily close", format: plain(2) },
  DCOILWTICO: { title: "WTI Crude Oil", tag: "OIL PRICE", subtitle: "Per barrel · daily", format: (value) => `$${value.toFixed(2)}` },
  DCOILBRENTEU: { title: "Brent Crude Oil", tag: "OIL PRICE", subtitle: "Per barrel · daily", format: (value) => `$${value.toFixed(2)}` },
  // RWA > Real estate (owner, 29 Dec 2026).
  CSUSHPINSA: { title: "US Home Prices", tag: "HOME PRICES", subtitle: "Case-Shiller · change from a year earlier · monthly", format: percent(2) },
  HOUST: { title: "US Housing Starts", tag: "HOUSING", subtitle: "New homes begun, thousands a year · monthly", format: thousands },
  HSN1F: { title: "US New Home Sales", tag: "HOUSING", subtitle: "New homes sold, thousands a year · monthly", format: thousands },
};

/** RWA Pipe funds. */
const FUNDS: Record<string, string> = {
  BUIDL: "BlackRock BUIDL", BENJI: "Franklin BENJI", USYC: "Circle USYC", USDY: "Ondo USDY", OUSG: "Ondo OUSG",
  WTGXX: "WisdomTree WTGXX", USTB: "Superstate USTB",
};

/** DeFiLlama token prices, by lower-case contract address: the token's name in place of a bare "RWA". */
const DEFILLAMA_TOKENS: Record<string, string> = {
  "0x45804880de22913dafe09f4980848ece6ecbaf78": "PAX Gold",
};
const price = (value: number) => `$${formatNumber(value, "en-US", { maximumFractionDigits: value >= 1000 ? 0 : 2 })}`;

export function sourcePanelLabels(source: string, metric: string, query: Record<string, unknown>, question = ""): SourcePanelLabels | null {
  if (source === "coinmarketcap") {
    const coin = name(COINS, text(query.cmcSlug));
    switch (metric) {
      case "fear_greed": return { tag: "SENTIMENT", title: "Fear and Greed Index", subtitle: "0 is extreme fear, 100 extreme greed", format: whole };
      case "altcoin_season": return { tag: "SENTIMENT", title: "Altcoin Season Index", subtitle: "Higher means altcoins beat Bitcoin", format: whole };
      case "btc_dominance": return { tag: "MARKET SHARE", title: "Bitcoin Dominance", subtitle: "Bitcoin's share of all crypto", format: percent(2) };
      case "total_market_cap": return { tag: "MARKET CAP", title: "Total Crypto Market", subtitle: "Value of all coins, in US dollars", format: bigUsd };
      case "stablecoin_market_cap": return { tag: "MARKET CAP", title: "All Stablecoins", subtitle: "Total value, in US dollars", format: bigUsd };
      case "percent_change_7d_lead": {
        const versus = name(COINS, text(query.versusCmcSlug));
        return { tag: "RACE", title: `${coin} vs ${versus}`, subtitle: "Price change over 7 days", headline: { label: "Yes if", value: `${coin} rises more` } };
      }
      case "cmc_rank": return { tag: "RANK", title: coin || "Coin rank", subtitle: "Rank by market value", headline: { label: "Yes if", value: "Top 3" } };
      default: return { tag: "CRYPTO", title: "Crypto market", subtitle: "CoinMarketCap figure" };
    }
  }
  if (source === "coinmarketcap-rwa") {
    const category = text(query.cmcCategory);
    if (metric === "category_market_cap" || category) {
      const title = /treasury bonds/i.test(category) ? "Tokenised Treasury Bonds" : category || "Tokenised assets";
      return { tag: "MARKET CAP", title, subtitle: "Total value · all issuers", format: bigUsd };
    }
    const asset = name(RWA_ASSETS, text(query.rwaSlug));
    if (metric === "tokenized_market_cap_lead") {
      const versus = name(RWA_ASSETS, text(query.versusRwaSlug));
      return { tag: "RACE", title: `Tokenised ${asset} vs ${versus}`, subtitle: "Total value · all issuers", headline: { label: "Yes if", value: `${asset} is worth more` } };
    }
    return { tag: "MARKET CAP", title: `Tokenised ${asset}`, subtitle: "Total value · all issuers", format: bigUsd };
  }
  if (source === "fred") {
    const series = FRED[text(query.seriesId).toUpperCase()];
    return series ? { tag: series.tag, title: series.title, subtitle: series.subtitle, format: series.format } : null;
  }
  if (source === "rwapipe") {
    const fund = FUNDS[text(query.fundSymbol).toUpperCase()] ?? (text(query.fundSymbol) || "Tokenised fund");
    if (metric === "apy") return { tag: "YIELD", title: fund, subtitle: "Fund yield · yearly", format: percent(2) };
    return { tag: "FUND VALUE", title: fund, subtitle: "Total value · all chains", format: bigUsd };
  }
  if (source === "defillama" && metric === "price") {
    const token = DEFILLAMA_TOKENS[text(query.tokenAddress).toLowerCase()];
    return token ? { tag: "PRICE", title: token, subtitle: "Token price in US dollars", format: price } : null;
  }
  if (source === "official-release") {
    const release = officialReleaseOf(query, question);
    return release ? { tag: release.tag, title: release.title, subtitle: release.subtitle, headline: release.headline, source: release.source } : null;
  }
  return null;
}
