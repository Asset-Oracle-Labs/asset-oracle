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
export type FeedSource = "Coinbase" | "Binance";

/** Each coin's market on each exchange. Gold is PAX Gold (one token = one troy ounce), as in the rounds. */
export const FEED_MARKETS: Record<QuickAssetKey, { coinbase: string; binance: string }> = {
  btc: { coinbase: "BTC-USD", binance: "BTCUSDT" },
  eth: { coinbase: "ETH-USD", binance: "ETHUSDT" },
  gold: { coinbase: "PAXG-USD", binance: "PAXGUSDT" },
  sol: { coinbase: "SOL-USD", binance: "SOLUSDT" },
  bnb: { coinbase: "BNB-USD", binance: "BNBUSDT" },
};

/** How many 1-minute candles the chart shows: the last hour. */
export const CHART_MINUTES = 60;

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

export function coinbaseCandlesUrlFor(product: string): string {
  return `https://api.exchange.coinbase.com/products/${product}/candles?granularity=60`;
}
export function binanceCandlesUrlFor(symbol: string): string {
  return `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=1m&limit=${CHART_MINUTES}`;
}
export function coinbaseCandlesUrl(asset: QuickAssetKey): string {
  return coinbaseCandlesUrlFor(FEED_MARKETS[asset].coinbase);
}
export function binanceCandlesUrl(asset: QuickAssetKey): string {
  return binanceCandlesUrlFor(FEED_MARKETS[asset].binance);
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

/** Oldest first, one candle per minute, the last `CHART_MINUTES`. */
function tidy(list: Candle[]): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const c of list) if (sane(c)) byTime.set(c.time, c);
  return [...byTime.values()].sort((a, b) => a.time - b.time).slice(-CHART_MINUTES);
}

/** Coinbase candles: [time, low, high, open, close, volume], newest first. */
export function parseCoinbaseCandles(body: unknown): Candle[] {
  if (!Array.isArray(body)) return [];
  return tidy(body.filter(Array.isArray).map((row: unknown[]) => ({
    time: num(row[0]), low: num(row[1]), high: num(row[2]), open: num(row[3]), close: num(row[4]),
  })));
}

/** Binance klines: [openTime ms, open, high, low, close, ...], oldest first. */
export function parseBinanceCandles(body: unknown): Candle[] {
  if (!Array.isArray(body)) return [];
  return tidy(body.filter(Array.isArray).map((row: unknown[]) => ({
    time: Math.floor(num(row[0]) / 1000), open: num(row[1]), high: num(row[2]), low: num(row[3]), close: num(row[4]),
  })));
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

/** Adds a trade price: updates the current minute's candle, or starts a new minute. Returns a new list. */
export function applyTick(candles: Candle[], price: number, time: number): Candle[] {
  const minute = Math.floor(time / 60) * 60;
  const last = candles[candles.length - 1];
  if (last && minute < last.time) return candles; // an old trade arriving late
  if (last && minute === last.time) {
    return [...candles.slice(0, -1), { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }];
  }
  const open = last?.close ?? price;
  return [...candles, { time: minute, open, high: Math.max(open, price), low: Math.min(open, price), close: price }].slice(-CHART_MINUTES);
}

/** Dollars with cents, like the rest of Quick Rounds. */
export function dollars(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** The move from one price to another, for the cards: "+$12.40 (+0.02%)". Null if either price is missing. */
export function priceMove(from: number, to: number): { text: string; direction: "up" | "down" | "same" } | null {
  if (!(from > 0) || !(to > 0)) return null;
  const diff = to - from;
  const cents = Math.round(diff * 100) / 100;
  const direction = cents > 0 ? "up" : cents < 0 ? "down" : "same";
  const sign = direction === "up" ? "+" : direction === "down" ? "-" : "";
  const pct = (diff / from) * 100;
  return { text: `${sign}${dollars(Math.abs(cents))} (${sign}${Math.abs(pct).toFixed(2)}%)`, direction };
}

/** A contract price (8 decimals) as a number of dollars; 0 when not recorded yet. */
export function contractPrice(value: bigint): number {
  return Number(value) / 1e8;
}
