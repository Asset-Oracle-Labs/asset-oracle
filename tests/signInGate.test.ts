import assert from "node:assert/strict";
import { test } from "node:test";
import { TAP_WINDOW_MS, canOpenSignInRequest, createSignInGateState, isUserRejection } from "../src/utils/signInGate.ts";

test("no sign-in request opens without a recent tap", () => {
  const state = createSignInGateState();
  assert.equal(canOpenSignInRequest(state, 1_000), false);
  state.lastTapAt = 1_000;
  assert.equal(canOpenSignInRequest(state, 1_000 + 5_000), true);
  assert.equal(canOpenSignInRequest(state, 1_000 + TAP_WINDOW_MS + 1), false);
});

test("after a cancel, nothing opens again until the user taps", () => {
  const state = createSignInGateState();
  state.lastTapAt = 1_000;
  state.lastDeclineAt = 2_000;
  // Background loads straight after the cancel: all blocked, even one-off follow-ups.
  assert.equal(canOpenSignInRequest(state, 2_500), false);
  assert.equal(canOpenSignInRequest(state, 2_500, { allowWithoutTap: true }), false);
  // The user taps again: one new request may open.
  state.lastTapAt = 3_000;
  assert.equal(canOpenSignInRequest(state, 3_100), true);
});

test("a follow-up to an action may open without a fresh tap", () => {
  const state = createSignInGateState();
  assert.equal(canOpenSignInRequest(state, 10_000, { allowWithoutTap: true }), true);
});

test("wallet cancellations are recognised in their usual forms", () => {
  assert.equal(isUserRejection({ code: 4001 }), true);
  assert.equal(isUserRejection({ name: "UserRejectedRequestError" }), true);
  assert.equal(isUserRejection(new Error("User rejected the request.")), true);
  assert.equal(isUserRejection({ message: "outer", cause: { code: 4001 } }), true);
  assert.equal(isUserRejection(new Error("Network error")), false);
  assert.equal(isUserRejection(null), false);
});
