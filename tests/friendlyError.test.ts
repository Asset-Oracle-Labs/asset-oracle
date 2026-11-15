import { test } from "node:test";
import assert from "node:assert/strict";
import { friendlyError } from "../src/utils/friendlyError.ts";

test("maps wallet rejections to a short message", () => {
  assert.equal(friendlyError(new Error("User rejected the request.")), "Request cancelled.");
});

test("maps insufficient funds", () => {
  assert.equal(friendlyError(new Error("insufficient funds for gas * price + value")), "Not enough funds.");
});

test("maps contract reverts", () => {
  assert.equal(friendlyError(new Error("execution reverted: MarketClosed")), "Action failed.");
});

test("accepts plain string errors", () => {
  assert.equal(friendlyError("Request timed out"), "Connection issue.");
});

test("never leaks unknown raw error text", () => {
  const raw = "0xdeadbeef internal provider stack trace at foo.js:12";
  assert.equal(friendlyError(new Error(raw)), "Action failed.");
});

test("uses a short custom fallback for unknown errors", () => {
  assert.equal(friendlyError(new Error("???"), "Could not load markets."), "Could not load markets.");
});

test("ignores fallbacks that are too long or empty", () => {
  assert.equal(friendlyError(null, "x".repeat(41)), "Action failed.");
  assert.equal(friendlyError(undefined, "   "), "Action failed.");
});
