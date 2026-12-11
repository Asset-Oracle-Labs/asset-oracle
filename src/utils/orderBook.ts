/**
 * Mainnet position exchange (Markets V6): users trade YES/NO positions with each other. Pure helpers, easy to test.
 * A price is token units per one whole position unit: 0.62 means 0.62 USDT for 1 USDT of stake on that side.
 */

export type ExchangeOrder = {
  id: bigint;
  maker: string;
  marketId: bigint;
  yesSide: boolean;
  isSell: boolean;
  amount: bigint;
  price: bigint;
  deposit: bigint;
};

const ZERO = "0x0000000000000000000000000000000000000000";

/** Live orders for one market and side: sells cheapest first, buys highest first (ties: oldest first). */
export function bookFor(orders: readonly ExchangeOrder[], marketId: bigint, yesSide: boolean) {
  const live = orders.filter((order) => order.maker.toLowerCase() !== ZERO && order.amount > 0n && order.marketId === marketId && order.yesSide === yesSide);
  const byId = (a: ExchangeOrder, b: ExchangeOrder) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const sells = live.filter((order) => order.isSell).sort((a, b) => (a.price < b.price ? -1 : a.price > b.price ? 1 : byId(a, b)));
  const buys = live.filter((order) => !order.isSell).sort((a, b) => (a.price > b.price ? -1 : a.price < b.price ? 1 : byId(a, b)));
  return { sells, buys };
}

/** The money for `amount` units at `price`, rounded up (the contract's costOf). */
export function costOf(amount: bigint, price: bigint, unit: bigint): bigint {
  return (amount * price + unit - 1n) / unit;
}

/** What a seller receives filling a buy order with `amount` units: the buyer's money less the fee (the contract's fillBuy). */
export function cashOutQuote(order: ExchangeOrder, amount: bigint, unit: bigint, feeBps: bigint): { paid: bigint; fee: bigint; net: bigint } {
  const take = amount > order.amount ? order.amount : amount;
  let paid = take === order.amount ? order.deposit : (take * order.price) / unit;
  if (paid > order.deposit) paid = order.deposit;
  const fee = (paid * feeBps) / 10_000n;
  return { paid, fee, net: paid - fee };
}

/** "0.62" → price in token units, or null when it is not a positive number. */
export function parsePrice(text: string, decimals: number): bigint | null {
  const value = text.trim();
  if (!/^\d*(\.\d*)?$/.test(value) || value === "" || value === ".") return null;
  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > decimals) return null;
  const units = BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt((fraction + "0".repeat(decimals)).slice(0, decimals) || "0");
  return units > 0n ? units : null;
}

/** Token units → "0.62" (up to 4 decimals). */
export function formatPrice(units: bigint, decimals: number): string {
  return (Number(units) / 10 ** decimals).toLocaleString("en-US", { maximumFractionDigits: 4 });
}
