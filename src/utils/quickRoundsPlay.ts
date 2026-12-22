/**
 * Quick Rounds play helpers (owner's request, 22 Dec 2026, after comparing the chart with Binance and a forex app):
 * your own bet on the chart with live winnings, the UP and DOWN split, the coin's recent results, a result pop-up when
 * your round ends, "Same again", your totals, and the alerts setting.
 *
 * Money follows the contract (QuickRoundsV2.claimableOf): a winner gets their stake back plus their share of the losing
 * side, less the round's fee on that share only; a round with nobody on one side, or the same start and close price,
 * is refunded. The result is judged from the round's own start price, so live winnings are worked out from that price.
 *
 * This file is pure (no React, no wallet library), so it can be tested.
 */
import type { Candle } from "./priceFeed";

/** Contract round states that mean the round is over: UP won, DOWN won, refund. */
const UP_WON = 4;
const DOWN_WON = 5;
const REFUND = 6;
const BPS = 10_000n;

/** Pure: the UP and DOWN shares of a round's stakes in whole percents that add up to 100; null when nothing is staked. */
export function poolSplit(upPool: bigint, downPool: bigint): { up: number; down: number } | null {
  const total = upPool + downPool;
  if (total <= 0n) return null;
  const up = Math.round(Number((upPool * 10_000n) / total) / 100);
  return { up, down: 100 - up };
}

function winnings(amount: bigint, up: boolean, upPool: bigint, downPool: bigint, feeBps: bigint): bigint {
  const winning = up ? upPool : downPool;
  const losing = up ? downPool : upPool;
  if (winning <= 0n) return 0n;
  const profit = (amount * losing) / winning;
  return profit - (profit * feeBps) / BPS;
}

/**
 * Pure: what a running bet would gain (+) or lose (-) if the round ended at the price now, in token units.
 * `ahead` is who leads so far (see aheadSoFar). A round with nobody on one side is refunded (0). Null when unknown.
 */
export function liveNet(amount: bigint, up: boolean, upPool: bigint, downPool: bigint, feeBps: bigint, ahead: "ahead" | "behind" | "level" | null): bigint | null {
  if (ahead === null || amount <= 0n) return null;
  if (upPool === 0n || downPool === 0n || ahead === "level") return 0n;
  if (ahead === "behind") return -amount;
  return winnings(amount, up, upPool, downPool, feeBps);
}

/** Pure: what a finished bet gained (+) or lost (-), in token units; 0 for a refund; null while the round runs. */
export function settledNet(state: number, amount: bigint, up: boolean, upPool: bigint, downPool: bigint, feeBps: bigint): bigint | null {
  if (state === REFUND) return 0n;
  if (state !== UP_WON && state !== DOWN_WON) return null;
  if (up !== (state === UP_WON)) return -amount;
  return winnings(amount, up, upPool, downPool, feeBps);
}

/** Pure: token units as a signed amount with two decimals: "+8.20", "-10.00", "0.00". */
export function signedAmount(units: bigint, decimals: number): string {
  const value = Number(units) / 10 ** decimals;
  const text = Math.abs(value).toFixed(2);
  if (text === "0.00") return "0.00";
  return `${value > 0 ? "+" : "-"}${text}`;
}

/** One finished bet, for the totals. */
export type PlayedRound = { round: number; net: bigint };
export type QuickTotals = { played: number; won: number; lost: number; refunded: number; net: bigint; winRate: number | null };

/** Pure: rounds played, won, lost and refunded, the net result, and the win rate (refunds left out), from `since` on. */
export function quickTotals(rounds: PlayedRound[], since = 0): QuickTotals {
  let won = 0, lost = 0, refunded = 0, net = 0n;
  for (const round of rounds) {
    if (round.round < since) continue;
    net += round.net;
    if (round.net > 0n) won += 1;
    else if (round.net < 0n) lost += 1;
    else refunded += 1;
  }
  const decided = won + lost;
  return { played: won + lost + refunded, won, lost, refunded, net, winRate: decided > 0 ? Math.round((won / decided) * 100) : null };
}

export type RoundOutcome = "up" | "down" | "same";

/**
 * Pure: how a round ended for the coin, from its recorded start and close prices (8-decimal contract prices and their
 * sources). Prices from different sources, or the same price, count as "same" (the contract refunds those). Null until
 * both prices are recorded.
 */
export function roundOutcome(startPrice: bigint, startSource: number, endPrice: bigint, endSource: number): RoundOutcome | null {
  if (startPrice === 0n || endPrice === 0n) return null;
  if (startSource !== endSource || startPrice === endPrice) return "same";
  return endPrice > startPrice ? "up" : "down";
}

/** Pure: the highest high and the lowest low on the chart, with their candles' times; null when the chart is flat or empty. */
export function highLow(candles: Candle[]): { high: number; highTime: number; low: number; lowTime: number } | null {
  if (candles.length < 2) return null;
  let high = candles[0]!, low = candles[0]!;
  for (const candle of candles) {
    if (candle.high > high.high) high = candle;
    if (candle.low < low.low) low = candle;
  }
  if (!(high.high > low.low)) return null;
  return { high: high.high, highTime: high.time, low: low.low, lowTime: low.time };
}

/** The last bet's side and stake, for "Same again". */
export type LastBet = { up: boolean; amount: string };

export function lastBetKey(chainId: number, contract: string, wallet: string): string {
  return `ao-quick-last-bet:${chainId}:${contract.toLowerCase()}:${wallet.toLowerCase()}`;
}

/** Pure: a saved last bet from storage text, or null if missing or not a stake from 1 to 100. */
export function parseLastBet(text: string | null): LastBet | null {
  if (!text) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!raw || typeof raw !== "object") return null;
  const { up, amount } = raw as { up?: unknown; amount?: unknown };
  if (typeof up !== "boolean" || typeof amount !== "string" || !/^\d{1,3}(\.\d{1,6})?$/.test(amount)) return null;
  const value = Number(amount);
  return value >= 1 && value <= 100 ? { up, amount } : null;
}

export function resultsSeenKey(chainId: number, contract: string, wallet: string): string {
  return `ao-quick-results-seen:${chainId}:${contract.toLowerCase()}:${wallet.toLowerCase()}`;
}

/** Pure: the rounds whose result pop-up was already shown, from storage text. */
export function parseSeen(text: string | null): number[] {
  if (!text) return [];
  try {
    const raw: unknown = JSON.parse(text);
    return Array.isArray(raw) ? raw.filter((round): round is number => Number.isSafeInteger(round)) : [];
  } catch { return []; }
}

/**
 * Pure: the finished rounds (newest first) that get a result pop-up: not shown before, and ended in the last
 * `maxAge` seconds (so opening the page days later doesn't bring up old results). `round` is the lock time; a round
 * ends 5 minutes after it.
 */
export function freshResults(settledRounds: number[], seen: number[], now: number, maxAge = 1800): number[] {
  const shown = new Set(seen);
  return settledRounds.filter((round) => !shown.has(round) && round + 300 >= now - maxAge).sort((a, b) => b - a);
}

/** The alerts setting: on unless the player turned it off. */
export const ALERTS_KEY = "ao-quick-alerts";
export function alertsOn(text: string | null): boolean {
  return text !== "off";
}

/**
 * Pure: how the coin moved over round `round` (lock time T, from T to T+5 min), from the chart's own exchange candles:
 * the price at a boundary is the close of the candle that ends there. Used for the last-10 strip when a round has no
 * recorded prices (owner's report, 22 Dec 2026: the strip showed only where the bot had recorded them). Null when the
 * chart doesn't cover the round.
 */
export function exchangeOutcome(candles: Candle[], step: number, round: number): RoundOutcome | null {
  const closeAt = (boundary: number) => candles.find((candle) => candle.time === boundary - step)?.close ?? null;
  const start = closeAt(round);
  const end = closeAt(round + 300);
  if (start === null || end === null) return null;
  const cents = Math.round((end - start) * 100);
  return cents > 0 ? "up" : cents < 0 ? "down" : "same";
}

/** A finished round's recorded data, as far as the refund reason needs it. */
export type RefundView = { upPool: bigint; downPool: bigint; startPrice: bigint; startSource: number; endPrice: bigint; endSource: number };

/**
 * Pure: why a round was refunded, in the contract's order (QuickRoundsV2.stateOf), as the end of the sentence
 * "Refunded because …".
 */
export function refundReason(view: RefundView): string {
  if (view.upPool === 0n || view.downPool === 0n) return "nobody bet the other way";
  if (view.startPrice === 0n) return "the round's start price wasn't recorded in time";
  if (view.endPrice === 0n) return "the round's close price wasn't recorded in time";
  if (view.startSource !== view.endSource) return "the start and close prices came from different sources";
  return "the price ended where it started";
}

/**
 * Pure: which side is ahead in the round that is running, from its price to beat (its start price) and the price now
 * (owner's request, 22 Dec 2026: "UP is winning by $75.60 so far"). Null until both prices are known.
 */
export function whoIsWinning(priceToBeat: number, priceNow: number | null): { side: "up" | "down" | "level"; by: number } | null {
  if (!(priceToBeat > 0) || priceNow === null || !(priceNow > 0)) return null;
  const by = Math.abs(priceNow - priceToBeat);
  if (by < 1e-9) return { side: "level", by: 0 };
  return { side: priceNow > priceToBeat ? "up" : "down", by };
}

/** Pure: how many of the given results were UP, DOWN and the same price (refunded). */
export function resultTally(outcomes: RoundOutcome[]): { up: number; down: number; same: number } {
  const tally = { up: 0, down: 0, same: 0 };
  for (const outcome of outcomes) tally[outcome] += 1;
  return tally;
}

/** Pure: how many different wallets bet UP and DOWN in one round, from its Bet events (a wallet keeps one side). */
export function walletsPerSide(bets: Array<{ round: number; account: string; up: boolean }>, round: number): { up: number; down: number } {
  const wallets = new Map<string, boolean>();
  for (const bet of bets) if (bet.round === round) wallets.set(bet.account.toLowerCase(), bet.up);
  let up = 0;
  for (const side of wallets.values()) if (side) up += 1;
  return { up, down: wallets.size - up };
}

/** Pure: the lock times of `count` finished rounds before the live one, newest first, skipping `page` pages. */
export function pastRounds(betting: number, round: number, count: number, page = 0): number[] {
  const newest = betting - 2 * round - page * count * round;
  return Array.from({ length: count }, (_, i) => newest - i * round);
}
