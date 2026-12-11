import assert from "node:assert/strict";
import { test } from "node:test";
import { readAgentPrefill } from "../src/utils/agentLink.ts";

test("an assistant's link fills in a plain amount, direction and tab", () => {
  assert.deepEqual(readAgentPrefill("?asset=btc&dir=up&amount=5&via=agent"), { fromAgent: true, amount: "5", direction: "up", tab: null });
  assert.deepEqual(readAgentPrefill("?side=yes&amount=2.5&via=agent"), { fromAgent: true, amount: "2.5", direction: null, tab: null });
  assert.equal(readAgentPrefill("?tab=mine&via=agent").tab, "mine");
});

test("anything that isn't a plain value is ignored", () => {
  for (const amount of ["-1", "0", "1e3", "1,000", "abc", "1.1234567", "", "9999999999"]) {
    assert.equal(readAgentPrefill(`?amount=${encodeURIComponent(amount)}`).amount, null, amount);
  }
  assert.equal(readAgentPrefill("?dir=sideways").direction, null);
  assert.equal(readAgentPrefill("?tab=admin").tab, null);
});

test("a page opened normally is not marked as prepared by an assistant", () => {
  assert.equal(readAgentPrefill("?side=no").fromAgent, false);
  assert.equal(readAgentPrefill("").fromAgent, false);
});
