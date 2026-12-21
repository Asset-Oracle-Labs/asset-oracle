import test from "node:test";
import assert from "node:assert/strict";
import { ambassadorSet, boostInput, isAmbassadorWallet, shortWallet } from "../src/utils/ambassadors.ts";

const A = "0xAbCdEf0123456789abcdef0123456789ABCDEF01";

test("the ambassador set is lower case and keeps wallet addresses only", () => {
  const set = ambassadorSet([A, "not-a-wallet", 42, null]);
  assert.equal(set.size, 1);
  assert.equal(isAmbassadorWallet(set, A.toLowerCase()), true);
  assert.equal(isAmbassadorWallet(set, A), true);
  assert.equal(isAmbassadorWallet(set, "0x" + "1".repeat(40)), false);
  assert.equal(isAmbassadorWallet(set, undefined), false);
  assert.equal(ambassadorSet(undefined).size, 0);
});

test("wallets are shortened the way the leaderboards show them", () => {
  assert.equal(shortWallet(A), "0xAbCdEf…CDEF01");
});

test("the boost box takes whole numbers from 0 to 100", () => {
  assert.equal(boostInput("25"), 25);
  assert.equal(boostInput(" 0 "), 0);
  assert.equal(boostInput("100"), 100);
  for (const bad of ["101", "-5", "2.5", "", "abc"]) assert.equal(boostInput(bad), null);
});
