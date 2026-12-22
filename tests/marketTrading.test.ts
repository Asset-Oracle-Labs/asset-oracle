import { test } from "node:test";
import assert from "node:assert/strict";
import { activityFor, centsText, holdersFor, ladderFor, lastPriceFor, pointsInRange, spreadOf } from "../src/utils/marketTrading.ts";

const A = "0xAAAA000000000000000000000000000000000001";
const B = "0xbbbb000000000000000000000000000000000002";

test("holders add stakes and follow position transfers", () => {
  const stakes = [
    { user: A, yesSide: true, net: 100n, block: 1n, logIndex: 0 },
    { user: B, yesSide: true, net: 40n, block: 2n, logIndex: 0 },
    { user: B, yesSide: false, net: 70n, block: 3n, logIndex: 0 },
  ];
  const transfers = [{ from: A, to: B, yesSide: true, amount: 30n, block: 4n, logIndex: 0 }];
  assert.deepEqual(holdersFor(stakes, transfers, true), [{ address: A.toLowerCase(), amount: 70n }, { address: B.toLowerCase(), amount: 70n }].sort((x, y) => x.address.localeCompare(y.address)));
  assert.deepEqual(holdersFor(stakes, transfers, false), [{ address: B.toLowerCase(), amount: 70n }]);
});

test("activity: newest first, fills read their order's side", () => {
  const stakes = [{ user: A, yesSide: true, net: 10n, block: 5n, logIndex: 1 }];
  const placed = [{ orderId: 7n, maker: B, yesSide: false, isSell: true, price: 400000n }];
  const fills = [{ orderId: 7n, taker: A, amount: 5n, paid: 2n, block: 9n, logIndex: 0 }];
  const items = activityFor(stakes, placed, fills);
  assert.equal(items[0].action, "Bought NO");
  assert.equal(items[0].price, 400000n);
  assert.equal(items[1].action, "Staked YES");
});

test("last price is the newest fill on that side", () => {
  const placed = [{ orderId: 1n, maker: A, yesSide: true, isSell: true, price: 600000n }, { orderId: 2n, maker: A, yesSide: true, isSell: false, price: 620000n }];
  const fills = [{ orderId: 1n, taker: B, amount: 1n, paid: 1n, block: 3n, logIndex: 0 }, { orderId: 2n, taker: B, amount: 1n, paid: 1n, block: 4n, logIndex: 0 }];
  assert.equal(lastPriceFor(placed, fills, true), 620000n);
  assert.equal(lastPriceFor(placed, fills, false), null);
});

test("ladder groups prices and runs totals outwards", () => {
  const order = (id: bigint, price: bigint, amount: bigint) => ({ id, maker: A, marketId: 1n, yesSide: true, isSell: true, amount, price, deposit: 0n });
  const rows = ladderFor([order(1n, 600000n, 10_000000n), order(2n, 600000n, 5_000000n), order(3n, 650000n, 10_000000n)], 1_000000n);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].amount, 15_000000n);
  assert.equal(rows[0].total, 9_000000n);
  assert.equal(rows[1].total, 15_500000n);
  assert.equal(rows[1].depthPercent, 100);
});

test("spread, cents and ranges", () => {
  assert.equal(spreadOf(640000n, 610000n), 30000n);
  assert.equal(spreadOf(null, 610000n), null);
  assert.equal(centsText(620000n, 6), "62¢");
  assert.equal(centsText(25000n, 6), "2.5¢");
  const now = Date.parse("2026-12-22T12:00:00Z");
  const points = [{ at: "2026-12-10T12:00:00Z" }, { at: "2026-12-20T12:00:00Z" }, { at: "2026-12-22T06:00:00Z" }];
  assert.equal(pointsInRange(points, "24H", now).length, 1);
  assert.equal(pointsInRange(points, "1H", now).length, 0);
  assert.equal(pointsInRange([{ at: "2026-12-22T09:30:00Z" }], "3H", now).length, 1);
  assert.equal(pointsInRange(points, "7D", now).length, 2);
  assert.equal(pointsInRange(points, "All", now).length, 3);
});
