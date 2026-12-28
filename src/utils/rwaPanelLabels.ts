import { formatNumber } from "./intlCache";

/**
 * Card labels for the RWA markets that used to show the wrong words (owner, 28 Dec 2026): DeFiLlama savings and
 * staking rates said "Total value locked" with a dollar sign, the US petrol price showed its FRED code GASREGW, and
 * the African stocks markets (NGN Market, Mansa Markets) said only "Market data". Matched by the data each market
 * reads, never by its wording. Null for every other market.
 */
export type RwaPanelLabels = { tag: string; title: string; subtitle: string; format?: (value: number) => string };

/** The DeFiLlama yield pools the RWA > Yield rate markets read. */
const DEFILLAMA_POOLS: Record<string, { title: string; subtitle: string }> = {
  "aa70268e-4b52-42bf-a116-608b370f9501": { title: "Aave USDC", subtitle: "Savings rate · yearly" },
  "d8c4eff5-c8a9-46fc-a888-057c4c668e72": { title: "Sky sUSDS", subtitle: "Savings rate · yearly" },
  "66985a81-9c51-46ca-9977-42b4fe7bc6df": { title: "Ethena sUSDe", subtitle: "Yield · yearly" },
  "747c1d2a-c668-4682-b9f9-296708a3dd90": { title: "Lido stETH", subtitle: "ETH staking rate · yearly" },
};

/** FRED's US pump-price series (RWA > Commodities), in dollars a gallon. */
const FUEL_SERIES: Record<string, { title: string; subtitle: string }> = {
  GASREGW: { title: "US Petrol Price", subtitle: "Weekly average · per gallon" },
  DGASUSGULF: { title: "US Gulf Coast Petrol", subtitle: "Daily price · per gallon" },
  GASDESW: { title: "US Diesel Price", subtitle: "Weekly average · per gallon" },
};

/** The NGX indices NGN Market reports. */
const NGX_INDICES: Record<string, string> = {
  ASI: "NGX All-Share Index",
  NGXOILGAS: "NGX Oil & Gas Index",
  NGXCNSMRGDS: "NGX Consumer Goods Index",
  NGXINDUSTR: "NGX Industrial Goods Index",
  NGXINS: "NGX Insurance Index",
  NGXPENSION: "NGX Pension Index",
};

/** The exchanges Mansa Markets reports, so a card names the exchange and where it is. */
const MANSA_EXCHANGES: Record<string, { name: string; place: string }> = {
  JSE: { name: "JSE", place: "South Africa" },
  NSE: { name: "NSE", place: "Kenya" },
  GSE: { name: "GSE", place: "Ghana" },
  EGX: { name: "EGX", place: "Egypt" },
  BRVM: { name: "BRVM", place: "West Africa" },
  NGX: { name: "NGX", place: "Nigeria" },
};
const MANSA_SHARES: Record<string, string> = { "JSE:MTN": "MTN Group" };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const percent = (value: number) => `${formatNumber(value, "en-US", { maximumFractionDigits: 2 })}%`;

export function rwaPanelLabels(source: string, metric: string, query: Record<string, unknown>): RwaPanelLabels | null {
  if (source === "defillama" && metric === "pool_apy") {
    const pool = DEFILLAMA_POOLS[text(query.poolId).toLowerCase()];
    return { tag: "RATE", title: pool?.title ?? "Yield rate", subtitle: pool?.subtitle ?? "Yearly rate", format: percent };
  }
  if (source === "fred") {
    const fuel = FUEL_SERIES[text(query.seriesId).toUpperCase()];
    return fuel ? { tag: "FUEL PRICE", ...fuel, format: (value) => `$${value.toFixed(3)}` } : null;
  }
  if (source === "ngnmarket") {
    const index = text(query.stockIndex).toUpperCase();
    const title = NGX_INDICES[index] ?? (index ? `NGX ${index} Index` : "NGX index");
    if (metric === "week_abs_change_pct") return { tag: "INDEX MOVE", title, subtitle: "Move either way this week · Nigeria", format: percent };
    return { tag: "INDEX", title, subtitle: "Nigerian Exchange · Nigeria" };
  }
  if (source === "mansa") {
    const code = text(query.exchangeCode).toUpperCase();
    const exchange = MANSA_EXCHANGES[code];
    const ticker = text(query.ticker).toUpperCase();
    if (ticker) {
      return {
        tag: "SHARE PRICE",
        title: MANSA_SHARES[`${code}:${ticker}`] ?? ticker,
        subtitle: exchange ? `Share price on the ${exchange.name} · ${exchange.place}` : "Share price",
      };
    }
    const indexName = text(query.indexName);
    const named = indexName && exchange && !indexName.toUpperCase().startsWith(exchange.name) ? `${exchange.name} ${indexName}` : indexName;
    return {
      tag: "INDEX",
      title: named ? `${named}${/\bindex$/i.test(named) ? "" : " Index"}` : exchange ? `${exchange.name} index` : "Stock index",
      subtitle: exchange ? `${exchange.place} stock market` : "Stock market index",
    };
  }
  return null;
}
