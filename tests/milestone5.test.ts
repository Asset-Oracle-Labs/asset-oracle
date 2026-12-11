import { strict as assert } from "node:assert";
import { test } from "node:test";
import { serverMessageOrFriendly } from "../src/utils/friendlyError.ts";

test("our own short server answers are shown; anything else stays friendly", () => {
  const ours = Object.assign(new Error("Links aren't allowed in comments."), { status: 400 });
  assert.equal(serverMessageOrFriendly(ours, "Couldn't post."), "Links aren't allowed in comments.");
  const expired = Object.assign(new Error("Wallet session expired."), { status: 401 });
  assert.notEqual(serverMessageOrFriendly(expired, "Couldn't post."), "Wallet session expired.");
  assert.equal(serverMessageOrFriendly(new Error("execution reverted 0x1234"), "Couldn't post."), "Action failed.");
});
