import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkTypedTwice,
  escrowGrantSteps,
  escrowRemoveSteps,
  ownershipState,
  rowsToAccept,
  rowsToOffer,
  rowsToPointFees,
  ZERO_ADDRESS,
} from "../src/utils/ownerHandover.ts";

const OLD = "0x1111111111111111111111111111111111111111";
const NEW = "0x2222222222222222222222222222222222222222";
const OTHER = "0x3333333333333333333333333333333333333333";
const BOT = "0x4444444444444444444444444444444444444444";

test("the new wallet must be typed twice, the same both times, and be a real address", () => {
  assert.match(checkTypedTwice("", "").problem!, /Type the wallet/);
  assert.match(checkTypedTwice("0x12", "").problem!, /not a wallet address/);
  assert.match(checkTypedTwice(ZERO_ADDRESS, ZERO_ADDRESS).problem!, /empty address/);
  assert.match(checkTypedTwice(NEW, "").problem!, /second time/);
  assert.match(checkTypedTwice(NEW, OTHER).problem!, /don't match/);
  assert.equal(checkTypedTwice(` ${NEW} `, NEW.toUpperCase().replace("0X", "0x")).address, NEW);
  assert.match(checkTypedTwice(BOT, BOT, [{ address: BOT, reason: "bot" }]).problem!, /bot/);
});

test("offer goes only from the connected owner, and skips contracts already offered to the new wallet", () => {
  const rows = [
    { owner: OLD, pendingOwner: ZERO_ADDRESS, readOk: true },
    { owner: OLD, pendingOwner: NEW, readOk: true },
    { owner: OTHER, pendingOwner: ZERO_ADDRESS, readOk: true },
    { owner: undefined, pendingOwner: undefined, readOk: false },
  ];
  assert.equal(rowsToOffer(rows, OLD, NEW).length, 1);
  assert.equal(rowsToOffer(rows, OLD, undefined).length, 0);
  assert.equal(rowsToOffer(rows, NEW, OTHER).length, 0);
  assert.equal(rowsToAccept(rows, NEW).length, 1);
  assert.equal(rowsToAccept(rows, OLD).length, 0);
  assert.equal(ownershipState(rows[0], OLD), "yours");
  assert.equal(ownershipState(rows[1], OLD), "offered");
  assert.equal(ownershipState(rows[1], NEW), "offered-to-you");
  assert.equal(ownershipState(rows[2], OLD), "owned-by-other");
  assert.equal(ownershipState(rows[3], OLD), "unread");
});

test("escrow roles: give only what is missing; remove the old wallet's only from a wallet that holds both roles", () => {
  assert.deepEqual(escrowGrantSteps({ admin: false, reviewer: false }), ["reviewer", "admin"]);
  assert.deepEqual(escrowGrantSteps({ admin: true, reviewer: false }), ["reviewer"]);
  assert.deepEqual(escrowGrantSteps({}), []);
  assert.deepEqual(escrowRemoveSteps({ admin: true, reviewer: true }, { admin: true, reviewer: true }), ["reviewer", "admin"]);
  assert.deepEqual(escrowRemoveSteps({ admin: true, reviewer: false }, { admin: true, reviewer: true }), []);
  assert.deepEqual(escrowRemoveSteps({ admin: true, reviewer: true }, { admin: false, reviewer: false }), []);
});

test("fees are pointed only on contracts the connected wallet owns, and Markets keeps its reward pool", () => {
  const POOL = "0x5555555555555555555555555555555555555555";
  const rows = [
    { kind: "market", owner: OLD, readOk: true, treasury: OTHER, rewardPool: POOL },
    { kind: "market", owner: OLD, readOk: true, treasury: OTHER, rewardPool: undefined },
    { kind: "exchange", owner: OLD, readOk: true, treasury: NEW },
    { kind: "quick", owner: OLD, readOk: true, treasury: OTHER },
    { kind: "quick", owner: OTHER, readOk: true, treasury: OTHER },
    { kind: "verify", owner: OLD, readOk: true },
    { kind: "exchange", owner: undefined, readOk: false, treasury: OTHER },
  ];
  const picked = rowsToPointFees(rows, OLD, NEW);
  assert.deepEqual(picked, [rows[0], rows[3]]);
  assert.deepEqual(rowsToPointFees(rows, OLD, ZERO_ADDRESS), []);
  assert.deepEqual(rowsToPointFees(rows, undefined, NEW), []);
});
