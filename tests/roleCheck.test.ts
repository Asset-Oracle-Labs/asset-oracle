import { test } from "node:test";
import assert from "node:assert/strict";
import { readVerifyCheckAnswer, roleCheckState } from "../src/utils/roleCheck.ts";

test("only a real 200 answer from the server says whether a wallet is a validator (owner, 19 Dec 2026)", () => {
  assert.deepEqual(readVerifyCheckAnswer(200, { enabled: true, validator: true }), { enabled: true, validator: true });
  assert.deepEqual(readVerifyCheckAnswer(200, { enabled: true, validator: false }), { enabled: true, validator: false });
  // A server restarting after a deploy, busy or rate limiting: an error to retry, never "not a validator".
  for (const status of [429, 500, 502, 503, 504]) {
    assert.throws(() => readVerifyCheckAnswer(status, { error: "Bad gateway" }), (error: unknown) => (error as { status?: number }).status === status);
  }
  // A 200 that is not the check's answer (an HTML page from a proxy) is not a "no" either.
  assert.throws(() => readVerifyCheckAnswer(200, null));
  assert.throws(() => readVerifyCheckAnswer(200, { enabled: true }));
});

test("a failed refresh keeps the last answer; with no answer it offers a retry, never no access", () => {
  assert.equal(roleCheckState({ hasAddress: true, allowed: true, isPending: false, isError: true }), "allowed");
  assert.equal(roleCheckState({ hasAddress: true, allowed: undefined, isPending: true, isError: false }), "checking");
  assert.equal(roleCheckState({ hasAddress: true, allowed: undefined, isPending: false, isError: true }), "unavailable");
  assert.equal(roleCheckState({ hasAddress: true, allowed: false, isPending: false, isError: false }), "denied");
  assert.equal(roleCheckState({ hasAddress: false, allowed: undefined, isPending: false, isError: false }), "denied");
});
