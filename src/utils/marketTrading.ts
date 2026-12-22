/** Pure helpers for the market page's Order book, Holders and Activity tabs, from on-chain events. */

import type { ExchangeOrder } from "./orderBook";

export type StakeEvent = { user: string; yesSide: boolean; net: bigint; block: bigint; logIndex: number };
export type TransferEvent = { from: string; to: string; yesSide: boolean; amount: bigint; block: bigint; logIndex: number };
export type PlacedEvent = { orderId: bigint; maker: string; yesSide: boolean; isSell: boolean; price: bigint };
export type FillEvent = { orderId: bigint; taker: string; amount: bigint; paid: bigint; block: bigint; logIndex: number };

export type Holder = { address: string; amount: bigint };

/** Pure: each wallet's stake on one side, after stakes and position transfers, largest first. */
export function holdersFor(stakes: readonly StakeEvent[], transfers: readonly TransferEvent[], yesSide: boolean, limit = 5): Holder[] {
  const totals = new Map<string, bigint>();
  const add = (address: string, amount: bigint) => {
    const key = address.toLowerCase();
    totals.set(key, (totals.get(key) ?? 0n) + amount);
  };
  for (const stake of stakes) if (stake.yesSide === yesSide) add(stake.user, stake.net);
  for (const transfer of transfers) {
    if (transfer.yesSide !== yesSide) continue;
    add(transfer.from, -transfer.amount);
    add(transfer.to, transfer.amount);
  }
  return [...totals.entries()]
    .filter(([, amount]) => amount > 0n)
    .map(([address, amount]) => ({ address, amount }))
    .sort((a, b) => (a.amount > b.amount ? -1 : a.amount < b.amount ? 1 : a.address.localeCompare(b.address)))
    .slice(0, limit);
}

export type ActivityItem = {
  key: string;
  who: string;
  /** "Staked YES", "Bought NO", "Sold YES". */
  action: string;
  amount: bigint;
  /** Price per 1 of stake, for exchange trades. */
  price: bigint | null;
  block: bigint;
};

/** Pure: stakes and exchange fills for one market, newest first. A fill of a sell order is a buy by the taker. */
export function activityFor(stakes: readonly StakeEvent[], placed: readonly PlacedEvent[], fills: readonly FillEvent[], limit = 20): ActivityItem[] {
  const orders = new Map(placed.map((order) => [order.orderId.toString(), order]));
  const items: Array<ActivityItem & { logIndex: number }> = stakes.map((stake) => ({
    key: `s-${stake.block}-${stake.logIndex}`, who: stake.user, action: `Staked ${stake.yesSide ? "YES" : "NO"}`,
    amount: stake.net, price: null, block: stake.block, logIndex: stake.logIndex,
  }));
  for (const fill of fills) {
    const order = orders.get(fill.orderId.toString());
    if (!order || fill.amount === 0n) continue;
    const side = order.yesSide ? "YES" : "NO";
    items.push({
      key: `f-${fill.block}-${fill.logIndex}`, who: fill.taker, action: `${order.isSell ? "Bought" : "Sold"} ${side}`,
      amount: fill.amount, price: order.price, block: fill.block, logIndex: fill.logIndex,
    });
  }
  return items
    .sort((a, b) => (a.block > b.block ? -1 : a.block < b.block ? 1 : b.logIndex - a.logIndex))
    .slice(0, limit)
    .map(({ logIndex: _logIndex, ...item }) => item);
}

/** Pure: the price of the newest fill on one side, or null. */
export function lastPriceFor(placed: readonly PlacedEvent[], fills: readonly FillEvent[], yesSide: boolean): bigint | null {
  const orders = new Map(placed.map((order) => [order.orderId.toString(), order]));
  let best: FillEvent | null = null;
  for (const fill of fills) {
    const order = orders.get(fill.orderId.toString());
    if (!order || order.yesSide !== yesSide || fill.amount === 0n) continue;
    if (!best || fill.block > best.block || (fill.block === best.block && fill.logIndex > best.logIndex)) best = fill;
  }
  return best ? orders.get(best.orderId.toString())!.price : null;
}

export type LadderRow = { price: bigint; amount: bigint; total: bigint; depthPercent: number };

/** Pure: orders grouped by price, each with the running total from the best price outwards and its bar width. */
export function ladderFor(orders: readonly ExchangeOrder[], unit: bigint): LadderRow[] {
  const byPrice = new Map<string, { price: bigint; amount: bigint }>();
  for (const order of orders) {
    const key = order.price.toString();
    const row = byPrice.get(key) ?? { price: order.price, amount: 0n };
    row.amount += order.amount;
    byPrice.set(key, row);
  }
  const rows = [...byPrice.values()];
  let running = 0n;
  const withTotals = rows.map((row) => {
    running += (row.amount * row.price) / unit;
    return { ...row, total: running };
  });
  const max = withTotals.length ? withTotals[withTotals.length - 1].total : 0n;
  return withTotals.map((row) => ({ ...row, depthPercent: max > 0n ? Number((row.total * 1000n) / max) / 10 : 0 }));
}

/** Pure: best sell minus best buy, or null when either side is empty. */
export function spreadOf(bestSell: bigint | null | undefined, bestBuy: bigint | null | undefined): bigint | null {
  if (bestSell === null || bestSell === undefined || bestBuy === null || bestBuy === undefined) return null;
  return bestSell > bestBuy ? bestSell - bestBuy : 0n;
}

/** Pure: a price (token units per 1 of stake) as cents, "62¢". */
export function centsText(price: bigint, decimals: number): string {
  const cents = (Number(price) / 10 ** decimals) * 100;
  return `${cents.toLocaleString("en-US", { maximumFractionDigits: cents < 10 ? 1 : 0 })}¢`;
}

export type OddsRange = "1H" | "3H" | "24H" | "7D" | "All";

/** Pure: the odds points inside a range, oldest first. */
export function pointsInRange<T extends { at: string }>(points: readonly T[], range: OddsRange, nowMs: number): T[] {
  const span = range === "1H" ? 3_600_000 : range === "3H" ? 3 * 3_600_000 : range === "24H" ? 86_400_000 : range === "7D" ? 7 * 86_400_000 : Infinity;
  return points.filter((point) => {
    const at = Date.parse(point.at);
    return Number.isFinite(at) && nowMs - at <= span;
  });
}
