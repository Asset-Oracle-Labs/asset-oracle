/** Small helpers for the text on a market card. Pure functions so they are easy to test. */

/** "2d 5h", "5h 10m" or "40m" until the market closes; "Closed" once the time has passed. */
export function formatClosesIn(closesAt: string | undefined, now: number = Date.now()): string {
  if (!closesAt) return "Closing time unavailable";
  const closes = Date.parse(closesAt);
  if (Number.isNaN(closes)) return "Closing time unavailable";
  const minutes = Math.floor((closes - now) / 60000);
  if (minutes <= 0) return "Closed";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `Closes in ${days}d ${hours}h`;
  if (hours > 0) return `Closes in ${hours}h ${mins}m`;
  return `Closes in ${mins}m`;
}

const SOURCE_NAMES: Record<string, string> = {
  coingecko: "CoinGecko",
  defillama: "DeFiLlama",
  fred: "FRED",
  exchangerate: "ExchangeRate-API",
  "world-bank": "World Bank",
  "football-data": "football-data",
  "api-nba": "API-NBA",
};

/** A reader-friendly name for the data source a market resolves from; empty when unknown. */
export function sourceName(sourceId: string | undefined): string {
  const key = (sourceId ?? "").trim().toLowerCase();
  return SOURCE_NAMES[key] ?? "";
}

/** The small line at the top of a card, such as "SPORTS · SOCCER" or "ECONOMICS". */
export function categoryLine(label: string, sport: string | null): string {
  const base = label.trim().toUpperCase();
  const names: Record<string, string> = { football: "SOCCER", "american-football": "NFL", mma: "UFC", "formula-1": "FORMULA 1" };
  return sport ? `${base} · ${names[sport] ?? sport.toUpperCase()}` : base;
}

const DECIDED_BY_NAMES: Record<string, string> = {
  coingecko: "CoinGecko", exchangerate: "ExchangeRate-API", fred: "FRED", bls: "US Bureau of Labor Statistics",
  assetclaw: "AssetClaw", assetchain: "Asset Chain (on-chain)", "open-meteo": "Open-Meteo", defillama: "DeFiLlama",
  "coinmarketcap-rwa": "CoinMarketCap", coinmarketcap: "CoinMarketCap", rwapipe: "RWA Pipe", ngnmarket: "NGN Market", mansa: "Mansa Markets", "football-data": "football-data.org", "api-nba": "API-Sports",
  "api-american-football": "API-Sports", livetennisapi: "Live Tennis API", "world-bank": "World Bank", dexscreener: "DEX Screener",
  cricketdata: "CricketData.org", "api-mma": "API-Sports", "api-rugby": "API-Sports", "jolpica-f1": "Jolpica F1",
};

/**
 * One line on a market card saying how its result is decided: "Official release · decided by validators" for markets
 * read from a publisher's own statement, "Source: CoinGecko · confirmed by validators" otherwise.
 */
export function decidedByLine(sourceId: string | null | undefined): string {
  const source = (sourceId ?? "").trim().toLowerCase();
  if (source === "official-release") return "Official release · decided by validators";
  const name = DECIDED_BY_NAMES[source];
  return name ? `Source: ${name} · confirmed by validators` : "Decided by validators";
}

/** Settled markets leave the site this many days after they are decided (matches the backend's default). */
export const SETTLED_MARKET_REMOVAL_DAYS = 30;

/** Finished markets leave the market lists this many days after they close (the server's list, owner 29 Dec 2026). */
export const FINISHED_LISTING_DAYS = 7;

/**
 * The line under a final market (settled, refunded, cancelled): when it leaves the market lists, 7 days after it
 * closed. Null for markets still running. Its own page stays until the site removes it, and positions and winnings
 * stay in the portfolio, read from the chain.
 */
export function removalLine(decidedAt: number | null | undefined, closesAt?: string | null, now = Date.now()): string | null {
  if (!decidedAt || !Number.isFinite(decidedAt)) return null;
  const closed = closesAt ? Date.parse(closesAt) : Number.NaN;
  const leaveAt = (Number.isFinite(closed) ? closed : decidedAt) + FINISHED_LISTING_DAYS * 86_400_000;
  // Counted in calendar days, so a market leaving later today says today, not tomorrow.
  const dayOf = (time: number) => { const day = new Date(time); return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()); };
  const days = Math.round((dayOf(leaveAt) - dayOf(now)) / 86_400_000);
  if (days <= 0) return "Leaving the lists today";
  const date = new Date(leaveAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return days === 1 ? `Leaves the lists tomorrow (${date})` : `Leaves the lists in ${days} days (${date})`;
}

/** The colour and effect style a market card wears. */
export type CardLook = "community" | "economics" | "rwa";

/**
 * Owner, 22 Dec 2026, option 2 of each: Prism for community cards (the picture banner, with one picture or two),
 * Teal-to-amber for Economics and Vault for RWA. Only colours and effects change; see marketCardLooks.css.
 */
export function cardLookOf(label: string, hasPictureBanner: boolean): CardLook | null {
  if (hasPictureBanner) return "community";
  const lower = label.toLowerCase();
  if (lower.includes("economic")) return "economics";
  if (lower.includes("rwa") || lower.includes("real world") || lower.includes("real-world")) return "rwa";
  return null;
}
