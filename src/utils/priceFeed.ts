/**
 * Live prices for the Quick Rounds chart and stake cards (owner's go-ahead, 11 Dec 2026). The browser reads them
 * straight from the exchanges, the same ones the bot uses for each round's result: Coinbase first, Binance if
 * Coinbase can't be reached. Only public market data is read; nothing is sent.
 *
 * This file is pure (no React), so it can be tested.
 */
import type { QuickAssetKey } from "../config/quickRoundsAssets";

/** One minute of prices. `time` is the minute's start in Unix seconds. */
export type Candle = { time: number; open: number; high: number; low: number; close: number };
/**
 * OKX: Pi Network's prices, which the browser reads through Asset Oracle's server (OKX, then Bitget or Kraken).
 * Result price: the price that settles the rounds, from Asset Oracle's server (see settleCandlesUrl).
 */
export type FeedSource = "Coinbase" | "Binance" | "OKX" | "Result price";

/** Each coin's market on each exchange. Gold is PAX Gold (one token = one troy ounce), as in the rounds. */
export const FEED_MARKETS: Record<QuickAssetKey, { coinbase: string; binance: string }> = {
  btc: { coinbase: "BTC-USD", binance: "BTCUSDT" },
  eth: { coinbase: "ETH-USD", binance: "ETHUSDT" },
  gold: { coinbase: "PAXG-USD", binance: "PAXGUSDT" },
  sol: { coinbase: "SOL-USD", binance: "SOLUSDT" },
  bnb: { coinbase: "BNB-USD", binance: "BNBUSDT" },
  zec: { coinbase: "ZEC-USD", binance: "ZECUSDT" },
  hype: { coinbase: "HYPE-USD", binance: "HYPEUSDT" },
  xrp: { coinbase: "XRP-USD", binance: "XRPUSDT" },
  // Not on Coinbase or Binance: read through Asset Oracle's server (quickCandlesUrl).
  pi: { coinbase: "", binance: "" },
};

/**
 * Which exchange each chart reads first; the other is the backup. Gold (PAX Gold) trades far more on Binance than on
 * Coinbase, where many minutes have no trade at all, so Gold's chart reads Binance first (owner's report, 19 Dec 2026).
 */
export const CHART_SOURCES: Record<QuickAssetKey, [FeedSource, FeedSource]> = {
  btc: ["Coinbase", "Binance"],
  eth: ["Coinbase", "Binance"],
  gold: ["Binance", "Coinbase"],
  sol: ["Coinbase", "Binance"],
  bnb: ["Coinbase", "Binance"],
  zec: ["Coinbase", "Binance"],
  hype: ["Coinbase", "Binance"],
  xrp: ["Coinbase", "Binance"],
  pi: ["OKX", "OKX"],
};

/** Pure: the chart sources to try for a coin, each once. */
export function chartSourcesFor(asset: QuickAssetKey): FeedSource[] {
  return [...new Set(CHART_SOURCES[asset])];
}

/**
 * Pi's candles from Asset Oracle's server, which reads OKX (then Bitget or Kraken). Same shape as Binance's klines.
 * `at` asks for the one 1-minute candle that opens at that minute.
 */
export function quickCandlesUrl(apiBase: string, asset: QuickAssetKey, step: number = 60, at?: number): string {
  const query = at === undefined ? `step=${step === 300 ? 300 : 60}` : `at=${Math.floor(at / 60) * 60}`;
  return `${apiBase.replace(/\/+$/, "")}/api/quick-rounds/candles?asset=${asset.toUpperCase()}&${query}`;
}

/**
 * The chart's candles in the price that settles the rounds (owner's report, 28 Dec 2026: "some of the charts are not
 * correct and don't tally with the result"). The chart used to draw one exchange, while mainnet settles on the middle of
 * Coinbase, Binance and Kraken. Asset Oracle's server works out each minute by the bot's own rule for this network
 * (mainnet: the middle of the three; testnet: Coinbase, Binance for a minute Coinbase has no candle; Pi: the middle of
 * Kraken, OKX and Bitget), so the candle that ends when a round ends closes on that round's result price.
 * Same shape as Binance's klines.
 */
export function settleCandlesUrl(apiBase: string, asset: QuickAssetKey, step: number = 60): string {
  return `${apiBase.replace(/\/+$/, "")}/api/quick-rounds/candles/settle?asset=${asset.toUpperCase()}&step=${step === 300 ? 300 : 60}`;
}

/**
 * Pure: the candles with each round's recorded price put in as the close of the candle that ends when that price was
 * taken (`recorded`: Unix time of a 5-minute boundary → the price the contract recorded for it). Once a round is
 * settled, the chart then shows exactly the price that decided it, whatever an exchange showed for that minute.
 */
export function withRecordedCloses(candles: Candle[], step: number, recorded: ReadonlyMap<number, number>): Candle[] {
  if (recorded.size === 0) return candles;
  let changed = false;
  const out = candles.map((candle) => {
    const price = recorded.get(candle.time + step);
    if (!(price !== undefined && price > 0) || price === candle.close) return candle;
    changed = true;
    return { ...candle, close: price, high: Math.max(candle.high, price), low: Math.min(candle.low, price) };
  });
  return changed ? out : candles;
}

/** How many candles the chart shows: the last hour of 1-minute candles, or the last 5 hours of 5-minute ones. */
export const CHART_MINUTES = 60;

/**
 * The chart's candle lengths in seconds (owner's request, 22 Dec 2026: timeframes like the exchange apps). 5 minutes is
 * one Quick Round, so each 5-minute candle is one round from its start price to its close.
 */
export const TIMEFRAMES = [60, 300] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];
const binanceInterval = (step: number) => (step === 300 ? "5m" : "1m");

/** A coin's US dollar market on Coinbase and on Binance. */
export type ExchangeMarket = { coinbase: string; binance: string };

/**
 * The Browse Markets cards whose coin trades on Coinbase and Binance draw the same live prices as Quick Rounds
 * (owner's go-ahead, 11 Dec 2026), keyed by the CoinGecko coin id the market settles on. Coins that trade on neither
 * (tokenised stocks, small Asset Chain and African tokens) keep the chart from our server.
 */
export const COIN_ID_MARKETS: Record<string, ExchangeMarket> = {
  bitcoin: FEED_MARKETS.btc,
  ethereum: FEED_MARKETS.eth,
  "pax-gold": FEED_MARKETS.gold,
  solana: FEED_MARKETS.sol,
  binancecoin: FEED_MARKETS.bnb,
  ripple: { coinbase: "XRP-USD", binance: "XRPUSDT" },
};

/** Pure: the exchange market for a CoinGecko US dollar price market, or null (other units and metrics have none). */
export function exchangeMarketFor(coinId: string, metric: string): ExchangeMarket | null {
  if (!/(^|\.)current_price\.usd$/.test(metric.trim().toLowerCase())) return null;
  return COIN_ID_MARKETS[coinId.trim().toLowerCase()] ?? null;
}

export function coinbaseCandlesUrlFor(product: string, step: number = 60): string {
  return `https://api.exchange.coinbase.com/products/${product}/candles?granularity=${step}`;
}
export function binanceCandlesUrlFor(symbol: string, step: number = 60): string {
  return `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${binanceInterval(step)}&limit=${CHART_MINUTES}`;
}
export function coinbaseCandlesUrl(asset: QuickAssetKey, step: number = 60): string {
  return coinbaseCandlesUrlFor(FEED_MARKETS[asset].coinbase, step);
}
export function binanceCandlesUrl(asset: QuickAssetKey, step: number = 60): string {
  return binanceCandlesUrlFor(FEED_MARKETS[asset].binance, step);
}
export const COINBASE_SOCKET = "wss://ws-feed.exchange.coinbase.com";
export function coinbaseSubscribe(asset: QuickAssetKey): string {
  return JSON.stringify({ type: "subscribe", product_ids: [FEED_MARKETS[asset].coinbase], channels: ["ticker"] });
}
export function binanceSocketUrl(asset: QuickAssetKey): string {
  return `wss://data-stream.binance.vision/ws/${FEED_MARKETS[asset].binance.toLowerCase()}@kline_1m`;
}

const num = (value: unknown) => (typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN);
const sane = (c: Candle) => [c.time, c.open, c.high, c.low, c.close].every((v) => Number.isFinite(v)) && c.close > 0;

/**
 * Oldest first, one candle for every minute of the last `CHART_MINUTES` (the hour up to the newest candle).
 *
 * Coinbase sends no row for a minute with no trades. Gold (PAXG) trades thinly there, so its hour used to arrive with
 * holes, and the chart drew the candles that were left side by side: the hour looked squeezed, the price jumped from one
 * candle to the next, and the round marks fell on the wrong minutes (owner's report, 19 Dec 2026). Now a minute with no
 * trades is filled in as a flat candle at the last price, which is what the price was during that minute.
 */
function tidy(list: Candle[], step = 60): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const c of list) if (sane(c)) byTime.set(c.time, c);
  const sorted = [...byTime.values()].sort((a, b) => a.time - b.time);
  const last = sorted[sorted.length - 1];
  if (!last) return [];
  // One candle from before the hour is kept, so a quiet first minute still has a price to start from.
  const firstInHour = sorted.findIndex((c) => c.time > last.time - CHART_MINUTES * step);
  return fillMinutes(sorted.slice(Math.max(0, firstInHour - 1)), step).slice(-CHART_MINUTES);
}

/**
 * Pure: the candles (oldest first) with every missing minute between the first and the last filled in as a flat candle
 * at the previous close. `step` is the candle length in seconds (60 unless the chart shows 5-minute candles).
 */
export function fillMinutes(sorted: Candle[], step = 60): Candle[] {
  const out: Candle[] = [];
  for (const candle of sorted) {
    const before = out[out.length - 1];
    if (before) {
      const close = before.close;
      for (let time = before.time + step; time + step <= candle.time; time += step) out.push({ time, open: close, high: close, low: close, close });
    }
    out.push(candle);
  }
  return out;
}

/** Coinbase candles: [time, low, high, open, close, volume], newest first. */
export function parseCoinbaseCandles(body: unknown, step = 60): Candle[] {
  if (!Array.isArray(body)) return [];
  return tidy(body.filter(Array.isArray).map((row: unknown[]) => ({
    time: num(row[0]), low: num(row[1]), high: num(row[2]), open: num(row[3]), close: num(row[4]),
  })), step);
}

/** Binance klines: [openTime ms, open, high, low, close, ...], oldest first. */
export function parseBinanceCandles(body: unknown, step = 60): Candle[] {
  if (!Array.isArray(body)) return [];
  return tidy(body.filter(Array.isArray).map((row: unknown[]) => ({
    time: Math.floor(num(row[0]) / 1000), open: num(row[1]), high: num(row[2]), low: num(row[3]), close: num(row[4]),
  })), step);
}

/** A trade price from a socket message, or null. Coinbase sends ticker messages; Binance sends 1-minute klines. */
export function parseTick(source: FeedSource, data: unknown): { price: number; time: number } | null {
  if (!data || typeof data !== "object") return null;
  const msg = data as Record<string, unknown>;
  if (source === "Coinbase") {
    if (msg.type !== "ticker") return null;
    const price = num(msg.price);
    const time = typeof msg.time === "string" ? Math.floor(Date.parse(msg.time) / 1000) : NaN;
    return Number.isFinite(price) && price > 0 && Number.isFinite(time) ? { price, time } : null;
  }
  const k = msg.k as Record<string, unknown> | undefined;
  if (!k) return null;
  const price = num(k.c);
  const time = Math.floor(num(msg.E) / 1000);
  return Number.isFinite(price) && price > 0 && Number.isFinite(time) ? { price, time } : null;
}

/** Adds a trade price: updates the current candle, or starts a new one. `step` is the candle length. Returns a new list. */
export function applyTick(candles: Candle[], price: number, time: number, step = 60): Candle[] {
  const minute = Math.floor(time / step) * step;
  const last = candles[candles.length - 1];
  if (last && minute < last.time) return candles; // an old trade arriving late
  if (last && minute === last.time) {
    return [...candles.slice(0, -1), { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }];
  }
  const open = last?.close ?? price;
  // Minutes with no trades in between stay on the chart as flat candles, so the hour keeps its shape.
  const quiet: Candle[] = [];
  if (last) for (let time = Math.max(last.time + step, minute - (CHART_MINUTES - 1) * step); time < minute; time += step) quiet.push({ time, open, high: open, low: open, close: open });
  return [...candles, ...quiet, { time: minute, open, high: Math.max(open, price), low: Math.min(open, price), close: price }].slice(-CHART_MINUTES);
}

/**
 * Pure: how many decimals a price needs. Cents for coins worth a dollar or more; more for cheaper coins such as Pi
 * Network (about $0.06), whose moves are a fraction of a cent and would otherwise show as no move at all.
 */
export function priceDecimals(price: number): number {
  const value = Math.abs(price);
  return !(value > 0) || value >= 1 ? 2 : value >= 0.01 ? 5 : 7;
}

/** Dollars with cents, like the rest of Quick Rounds. `scale` is the price this amount belongs to (for a difference). */
export function dollars(value: number, scale: number = value): string {
  const decimals = priceDecimals(scale);
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** The move from one price to another, for the cards: "+$12.40 (+0.02%)". Null if either price is missing. */
export function priceMove(from: number, to: number): { text: string; direction: "up" | "down" | "same" } | null {
  if (!(from > 0) || !(to > 0)) return null;
  const diff = to - from;
  const unit = 10 ** priceDecimals(from);
  const cents = Math.round(diff * unit) / unit;
  const direction = cents > 0 ? "up" : cents < 0 ? "down" : "same";
  const sign = direction === "up" ? "+" : direction === "down" ? "-" : "";
  const pct = (diff / from) * 100;
  return { text: `${sign}${dollars(Math.abs(cents), from)} (${sign}${Math.abs(pct).toFixed(2)}%)`, direction };
}

/** A contract price (8 decimals) as a number of dollars; 0 when not recorded yet. */
export function contractPrice(value: bigint): number {
  return Number(value) / 1e8;
}

/**
 * One Quick Round's entry, for the chart (owner's request, 19 Dec 2026: show every predictor's entry price). The
 * contract records one entry price per round, its start price: the price when betting closes, which every bet in that
 * round is judged from. `price` is that recorded price; `up` and `down` count the wallets that bet each way.
 */
export type RoundEntry = { round: number; price: number; up: number; down: number; mine: boolean };

/**
 * Pure: the rounds that have at least one bet and a recorded start price, oldest first. `bets` are the contract's Bet
 * events; a wallet that adds to its stake is counted once.
 */
export function roundEntries(
  bets: Array<{ round: number; account: string; up: boolean }>,
  startPrices: Map<number, number>,
  me?: string | null,
): RoundEntry[] {
  const byRound = new Map<number, Map<string, boolean>>();
  for (const bet of bets) {
    const wallets = byRound.get(bet.round) ?? new Map<string, boolean>();
    wallets.set(bet.account.toLowerCase(), bet.up);
    byRound.set(bet.round, wallets);
  }
  const mine = me?.toLowerCase();
  const out: RoundEntry[] = [];
  for (const [round, wallets] of byRound) {
    const price = startPrices.get(round) ?? 0;
    if (!(price > 0)) continue;
    const sides = [...wallets.values()];
    out.push({ round, price, up: sides.filter(Boolean).length, down: sides.filter((up) => !up).length, mine: Boolean(mine && wallets.has(mine)) });
  }
  return out.sort((a, b) => a.round - b.round);
}

/** Pure: the label beside a round's entry price, like "Entry 4:05 · 2 UP · 1 DOWN · you". */
export function entryLabel(entry: RoundEntry, time: string): string {
  const sides = [entry.up > 0 ? `${entry.up} UP` : "", entry.down > 0 ? `${entry.down} DOWN` : ""].filter(Boolean);
  return [`Entry ${time}`, ...sides, entry.mine ? "you" : ""].filter(Boolean).join(" · ");
}
