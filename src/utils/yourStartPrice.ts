/**
 * Each player's own start price in Quick Rounds (owner's request, 21 Dec 2026): after staking, the player sees the
 * price at which they entered, then the price now while the round runs, then the close price once it settles, so they
 * can follow their bet from start to close.
 *
 * The contract records no price per bet: every bet in a round is judged from the round's own price when betting closes.
 * So a player's start price is kept here, in the browser:
 *  - when the bet goes through on this device, the live price at that moment (the same price the chart shows);
 *  - otherwise (a bet made on another device, or before this change), the 1-minute price from the exchange for the
 *    minute the bet was recorded on chain.
 * A wallet that adds to its stake in the same round gets the average of its prices, weighted by amount.
 *
 * This file is pure (no React), so it can be tested.
 */
import { FEED_MARKETS, quickCandlesUrl, type Candle, type FeedSource } from "./priceFeed";
import type { QuickAssetKey } from "../config/quickRoundsAssets";

/** One bet's start price. `amount` is the stake in token units, as a string (bigint text). */
export type BetPrice = { amount: string; price: number; from: "live" | "chart" };
/** Per round (lock time), per block of the Bet: that bet's price. */
export type SavedStartPrices = Record<string, Record<string, BetPrice>>;
/** Per round, per block of the Bet: the amount staked (from the contract's Bet events). */
export type RoundBets = Record<string, Record<string, string>>;

export function startPricesKey(chainId: number, contract: string, wallet: string): string {
  return `ao-quick-start-prices:${chainId}:${contract.toLowerCase()}:${wallet.toLowerCase()}`;
}

/** Pure: saved start prices from storage text, dropping anything malformed. */
export function parseStartPrices(text: string | null): SavedStartPrices {
  if (!text) return {};
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return {}; }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: SavedStartPrices = {};
  for (const [round, bets] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(round) || !bets || typeof bets !== "object" || Array.isArray(bets)) continue;
    for (const [block, bet] of Object.entries(bets as Record<string, unknown>)) {
      const b = bet as Partial<BetPrice> | null;
      if (!/^\d+$/.test(block) || !b || typeof b.amount !== "string" || !/^\d+$/.test(b.amount) || typeof b.price !== "number"
        || !Number.isFinite(b.price) || !(b.price > 0) || (b.from !== "live" && b.from !== "chart")) continue;
      (out[round] ??= {})[block] = { amount: b.amount, price: b.price, from: b.from };
    }
  }
  return out;
}

/** Pure: the saved prices with one bet's price added (an earlier price for the same bet is kept, live over chart). */
export function withBetPrice(saved: SavedStartPrices, round: number, block: bigint, bet: BetPrice): SavedStartPrices {
  const key = String(round);
  const existing = saved[key]?.[block.toString()];
  if (existing && (existing.from === "live" || bet.from === "chart")) return saved;
  return { ...saved, [key]: { ...saved[key], [block.toString()]: bet } };
}

/** Pure: keeps only the newest `max` rounds, so storage stays small. */
export function trimStartPrices(saved: SavedStartPrices, max = 500): SavedStartPrices {
  const rounds = Object.keys(saved).sort((a, b) => Number(b) - Number(a)).slice(0, max);
  return Object.fromEntries(rounds.map((round) => [round, saved[round]!]));
}

/**
 * Pure: the player's start price in one round: the average of their bets' prices, weighted by amount. `bets` are the
 * round's Bet events for this wallet (block → amount), when known. Null if no bet in the round has a price yet.
 * `missing` lists the blocks of known bets that still need a price.
 */
export function yourStartPrice(saved: SavedStartPrices, round: number, bets?: Record<string, string>): { price: number; missing: string[] } | null {
  const priced = saved[String(round)] ?? {};
  const missing = Object.keys(bets ?? {}).filter((block) => !priced[block]);
  let weight = 0;
  let sum = 0;
  for (const bet of Object.values(priced)) {
    const amount = Number(bet.amount);
    if (!(amount > 0)) continue;
    weight += amount;
    sum += bet.price * amount;
  }
  return weight > 0 ? { price: sum / weight, missing } : null;
}

/** The exchange's 1-minute candle for the minute that starts at `minute` (Unix seconds). */
export function candleAtUrl(source: FeedSource, asset: QuickAssetKey, minute: number, apiBase: string = ""): string {
  const start = Math.floor(minute / 60) * 60;
  if (source === "OKX") return quickCandlesUrl(apiBase, asset, 60, start);
  if (source === "Coinbase") {
    const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
    return `https://api.exchange.coinbase.com/products/${FEED_MARKETS[asset].coinbase}/candles?granularity=60&start=${iso(start)}&end=${iso(start + 60)}`;
  }
  return `https://data-api.binance.vision/api/v3/klines?symbol=${FEED_MARKETS[asset].binance}&interval=1m&startTime=${start * 1000}&limit=1`;
}

/**
 * Pure: the price at `time` from the minute's candle: its open in the first half of the minute, its close in the
 * second half. Null if no candle covers that minute.
 */
export function priceAt(candles: Candle[], time: number): number | null {
  const minute = Math.floor(time / 60) * 60;
  const candle = candles.find((c) => c.time === minute);
  if (!candle) return null;
  return time - minute < 30 ? candle.open : candle.close;
}

/** Pure: who is ahead so far, for a stake card: the player's side wins if the price now stays where it is. */
export function aheadSoFar(up: boolean, judgedFrom: number, now: number): "ahead" | "behind" | "level" | null {
  if (!(judgedFrom > 0) || !(now > 0)) return null;
  const cents = Math.round((now - judgedFrom) * 100);
  if (cents === 0) return "level";
  return (cents > 0) === up ? "ahead" : "behind";
}
