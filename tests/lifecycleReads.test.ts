import { test } from "node:test";
import assert from "node:assert/strict";
import { isFinalLifecycle, lifecycleStatusFromName, splitChainReads } from "../src/utils/lifecycleReads.ts";

test("server state names map to the contract's status numbers", () => {
  assert.equal(lifecycleStatusFromName("OPEN"), 0);
  assert.equal(lifecycleStatusFromName("settled"), 3);
  assert.equal(lifecycleStatusFromName("ARBITRATION"), 6);
  assert.equal(lifecycleStatusFromName(null), null);
  assert.equal(lifecycleStatusFromName("UNKNOWN"), null);
});

test("only settled, refunded and cancelled are final", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(isFinalLifecycle), [false, false, false, true, true, true, false]);
  assert.equal(isFinalLifecycle(undefined), false);
});

test("markets that can still change are read first; final ones once; saved final ones not at all", () => {
  const markets = [
    { id: "open", onchainLifecycleStatus: "OPEN" },
    { id: "closed", onchainLifecycleStatus: "CLOSED" },
    { id: "disputed", onchainLifecycleStatus: "DISPUTED" },
    { id: "unknown", onchainLifecycleStatus: null },
    { id: "settled-new", onchainLifecycleStatus: "SETTLED" },
    { id: "refunded-new", onchainLifecycleStatus: "REFUNDABLE" },
    { id: "settled-saved", onchainLifecycleStatus: "SETTLED" },
    { id: "saved-final-server-stale", onchainLifecycleStatus: "CLOSED" },
    { id: "saved-open-now-settled", onchainLifecycleStatus: "SETTLED" },
  ];
  const saved: Record<string, number> = { "settled-saved": 3, "saved-final-server-stale": 4, "saved-open-now-settled": 0 };
  const { changing, finalUnread } = splitChainReads(markets, (id) => saved[id]);
  assert.deepEqual(changing.map((market) => market.id), ["open", "closed", "disputed", "unknown"]);
  assert.deepEqual(finalUnread.map((market) => market.id), ["settled-new", "refunded-new", "saved-open-now-settled"]);
});

test("a big catalogue with few open markets reads only the open ones first", () => {
  const markets = Array.from({ length: 2800 }, (_, index) => ({ id: String(index), onchainLifecycleStatus: index < 280 ? "OPEN" : "SETTLED" }));
  const { changing, finalUnread } = splitChainReads(markets, () => undefined);
  assert.equal(changing.length, 280);
  assert.equal(finalUnread.length, 2520);
});
