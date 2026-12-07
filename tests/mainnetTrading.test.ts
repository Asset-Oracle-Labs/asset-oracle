import { test } from "node:test";
import assert from "node:assert/strict";
import { bookFor, cashOutQuote, costOf, formatPrice, parsePrice, type ExchangeOrder } from "../src/utils/orderBook.ts";
import { addLeg, orderedLegs, slipProblem, type ParlayLeg } from "../src/utils/parlaySlip.ts";

const order = (id: number, isSell: boolean, price: number, amount = 10_000_000n, extra: Partial<ExchangeOrder> = {}): ExchangeOrder => ({
  id: BigInt(id), maker: "0x00000000000000000000000000000000000000a1", marketId: 7n, yesSide: true, isSell, amount,
  price: BigInt(price), deposit: isSell ? 0n : costOf(amount, BigInt(price), 1_000_000n), ...extra,
});

test("the book: cheapest sells first, highest buys first, only this market and side", () => {
  const { sells, buys } = bookFor([
    order(1, true, 700_000), order(2, true, 600_000), order(3, false, 500_000), order(4, false, 550_000),
    order(5, false, 900_000, 1n, { yesSide: false }), order(6, true, 100_000, 1n, { marketId: 8n }),
    order(7, true, 100_000, 0n, { maker: "0x0000000000000000000000000000000000000000" }),
  ], 7n, true);
  assert.deepEqual(sells.map((o) => o.id), [2n, 1n]);
  assert.deepEqual(buys.map((o) => o.id), [4n, 3n]);
});

test("cash out quote matches the contract: part fills round down, the last takes the deposit, 1% fee", () => {
  const buy = order(1, false, 620_000, 10_000_000n);
  assert.equal(buy.deposit, 6_200_000n);
  assert.deepEqual(cashOutQuote(buy, 4_000_000n, 1_000_000n, 100n), { paid: 2_480_000n, fee: 24_800n, net: 2_455_200n });
  assert.deepEqual(cashOutQuote(buy, 99_000_000n, 1_000_000n, 100n), { paid: 6_200_000n, fee: 62_000n, net: 6_138_000n });
});

test("prices parse and print", () => {
  assert.equal(parsePrice("0.62", 6), 620_000n);
  assert.equal(parsePrice("1.5", 18), 1_500_000_000_000_000_000n);
  assert.equal(parsePrice("0", 6), null);
  assert.equal(parsePrice("abc", 6), null);
  assert.equal(parsePrice("0.1234567", 6), null);
  assert.equal(formatPrice(620_000n, 6), "0.62");
});

const leg = (marketId: string, closesAt: number, yesSide = true): ParlayLeg => ({ marketId, question: `Q${marketId}`, closesAt, yesSide });

test("parlay slip: ordered by close, at most five, each closing after the one before", () => {
  let legs: ParlayLeg[] = [];
  for (const [id, close] of [["3", 300], ["1", 100], ["2", 200]] as const) legs = addLeg(legs, leg(id, close)).legs;
  assert.deepEqual(orderedLegs(legs).map((l) => l.marketId), ["1", "2", "3"]);
  assert.equal(addLeg(legs, leg("2", 200, false)).legs.find((l) => l.marketId === "2")?.yesSide, false);
  for (const id of ["4", "5"]) legs = addLeg(legs, leg(id, Number(id) * 100)).legs;
  assert.match(addLeg(legs, leg("6", 600)).error ?? "", /at most 5/);
  assert.equal(slipProblem(legs, 50), null);
  assert.match(slipProblem([leg("1", 100)], 50) ?? "", /at least 2/);
  assert.match(slipProblem([leg("1", 100), leg("2", 100)], 50) ?? "", /same time/);
  assert.match(slipProblem([leg("1", 100), leg("2", 200)], 150) ?? "", /closed/);
});
