import assert from "node:assert/strict";
import { test } from "node:test";
import { parseParlayPicks, readAgentPrefill } from "../src/utils/agentLink.ts";

test("an assistant's link fills in a plain amount, direction and tab", () => {
  const none = { trade: null, side: null, price: null, parlay: [] };
  assert.deepEqual(readAgentPrefill("?asset=btc&dir=up&amount=5&via=agent"), { fromAgent: true, amount: "5", direction: "up", tab: null, ...none });
  assert.deepEqual(readAgentPrefill("?side=yes&amount=2.5&via=agent"), { fromAgent: true, amount: "2.5", direction: null, tab: null, ...none, side: "yes" });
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

test("a trade link fills in the action, side, amount and a price below 1", () => {
  const link = readAgentPrefill("?trade=sell&side=no&amount=4&price=0.62&via=agent");
  assert.equal(link.trade, "sell");
  assert.equal(link.side, "no");
  assert.equal(link.amount, "4");
  assert.equal(link.price, "0.62");
  assert.equal(readAgentPrefill("?trade=cashout").trade, "cashout");
  for (const price of ["1", "1.5", "0", "0.0", "-0.5", "0.1234567", "abc", ".5e1"]) {
    assert.equal(readAgentPrefill(`?price=${encodeURIComponent(price)}`).price, null, price);
  }
  assert.equal(readAgentPrefill("?price=.5").price, ".5");
  assert.equal(readAgentPrefill("?trade=withdraw").trade, null);
});

test("a parlay link gives 2 to 5 distinct picks, or none", () => {
  assert.deepEqual(parseParlayPicks("12y,15n,20Y"), [
    { marketId: "12", yesSide: true }, { marketId: "15", yesSide: false }, { marketId: "20", yesSide: true },
  ]);
  for (const raw of ["12y", "12y,12n", "12y,15x", "0y,15n", "1y,2y,3y,4y,5y,6y", "12y;15n", "", null]) {
    assert.deepEqual(parseParlayPicks(raw), [], String(raw));
  }
  assert.equal(readAgentPrefill("?parlay=3y,4n&amount=10&via=agent").parlay.length, 2);
});
