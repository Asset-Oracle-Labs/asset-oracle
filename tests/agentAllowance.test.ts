import { test } from "node:test";
import assert from "node:assert/strict";
import { privateKeyToAccount } from "viem/accounts";
import {
  AGENT_ACTIONS, LAUNCH_DAILY_CEILING_USDT, actionMask, actionsIn, agentKeyChecked, allowanceProblem, allowanceSummary, allowanceWarnings,
  defaultAllowanceForm, exchangeApprovalReady, needsExtraConfirm, newPairingCode, pairingMessage, pairingSigned, priceBps, type AllowanceForm,
} from "../src/config/agentAllowance.ts";

const form: AllowanceForm = {
  dailyBudget: 2_000, perAction: 500, perMarket: 1_000, days: 30, maxActionsPerDay: 1_440, actions: ["STAKE", "QUICK_BET"],
  minSellPrice: 0.8, maxBuyPrice: 0.95,
};

test("agent allowance: action bits match the contract's order", () => {
  assert.deepEqual(AGENT_ACTIONS.map((action) => action.key), ["STAKE", "QUICK_BET", "PLACE_BUY", "PLACE_SELL", "FILL_SELL", "FILL_BUY", "CANCEL_ORDER", "PARLAY"]);
  assert.equal(actionMask(["STAKE", "QUICK_BET"]), 0b11);
  assert.equal(actionMask(["PARLAY"]), 0b1000_0000);
  assert.deepEqual(actionsIn(0b1000_0101), ["STAKE", "PLACE_BUY", "PARLAY"]);
});

test("agent allowance: the launch ceiling is 10,000 USDT a day per chain", () => {
  assert.equal(LAUNCH_DAILY_CEILING_USDT, 10_000);
  assert.equal(allowanceProblem({ ...form, dailyBudget: 10_000, perAction: 10_000 }, LAUNCH_DAILY_CEILING_USDT), null);
  assert.match(allowanceProblem({ ...form, dailyBudget: 10_001 }, LAUNCH_DAILY_CEILING_USDT) ?? "", /10,000/);
});

test("agent allowance: a form with a gap says what to fix", () => {
  assert.equal(allowanceProblem(form, 10_000), null);
  assert.match(allowanceProblem({ ...form, perAction: 3_000 }, 10_000) ?? "", /largest single action/);
  assert.match(allowanceProblem({ ...form, days: 181 }, 10_000) ?? "", /180/);
  assert.match(allowanceProblem({ ...form, actions: [] }, 10_000) ?? "", /at least one/);
});

test("agent allowance: the read-back names every limit and the end date", () => {
  const text = allowanceSummary(form, "BNB Smart Chain", new Date("2027-01-19T12:00:00Z"));
  assert.match(text, /stake on markets and bet on quick rounds on BNB Smart Chain/);
  assert.match(text, /2,000 USDT a day, 500 USDT at most in one action and 1,000 USDT at most in one market, until 19 January 2027/);
});

test("agent allowance: large budgets, long allowances and sales get a warning", () => {
  assert.deepEqual(allowanceWarnings(form, 10_000), []);
  assert.equal(allowanceWarnings({ ...form, dailyBudget: 6_000, days: 120, actions: ["FILL_BUY"] }, 10_000).length, 3);
});

test("agent allowance: a link's agent key counts only once it has signed the pairing message", () => {
  const key = "0x1111111111111111111111111111111111aBcDeF";
  assert.equal(agentKeyChecked(key, key, false), false);
  assert.equal(agentKeyChecked(key, key, true), true);
  assert.equal(agentKeyChecked(key, null, false), true, "a key the person pasted themselves");
  assert.equal(agentKeyChecked(key, "0x2222222222222222222222222222222222222222", false), true, "the person replaced the link's key");
});

test("agent allowance: the pairing signature must be the agent key's, for this wallet, chain and code (AUD-M2)", async () => {
  const agent = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
  const thief = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
  const wallet = "0x3333333333333333333333333333333333333333";
  const pairing = { wallet, agent: agent.address, chainId: 56, code: "A1B2C3D4E5" };
  const message = pairingMessage(pairing);
  assert.match(message, /Agent key: 0x[0-9a-f]{40}/);
  assert.match(message, /Code: A1B2C3D4E5/);
  assert.match(message, /moves no money/);
  const signature = await agent.signMessage({ message });
  assert.equal(await pairingSigned({ ...pairing, signature }), true);
  assert.equal(await pairingSigned({ ...pairing, signature: await thief.signMessage({ message }) }), false, "another key's signature");
  assert.equal(await pairingSigned({ ...pairing, code: "FFFFFFFFFF", signature }), false, "a signature from another visit");
  assert.equal(await pairingSigned({ ...pairing, chainId: 8453, signature }), false, "a signature for another chain");
  assert.equal(await pairingSigned({ ...pairing, wallet: "0x4444444444444444444444444444444444444444", signature }), false, "a signature for another person");
  assert.equal(await pairingSigned({ ...pairing, signature: "0x1234" }), false);
  assert.match(newPairingCode(), /^[0-9A-F]{10}$/);
  assert.notEqual(newPairingCode(), newPairingCode());
});

test("agent allowance: the exchange approval waits for the exchange's gateway to be this chain's allowance (AUD-M3)", () => {
  const gateway = "0x5555555555555555555555555555555555555555";
  assert.equal(exchangeApprovalReady(gateway, { status: "success", data: gateway.toUpperCase().replace("0X", "0x") }), true);
  assert.equal(exchangeApprovalReady(gateway, { status: "success", data: "0x0000000000000000000000000000000000000000" }), false, "gateway not set yet");
  assert.equal(exchangeApprovalReady(gateway, { status: "success", data: "0x6666666666666666666666666666666666666666" }), false, "a different gateway");
  assert.equal(exchangeApprovalReady(gateway, { status: "error" }), false, "can't read it on the next version");
  assert.equal(exchangeApprovalReady(gateway, { status: "pending" }), false);
  assert.equal(exchangeApprovalReady(undefined, { status: "error" }), true, "today's exchange has no gateway");
  assert.equal(exchangeApprovalReady(undefined, { status: "success", data: "0x0000000000000000000000000000000000000000" }), false, "a next-version exchange before the site knows its allowance");
});

test("agent allowance: the starting limits are small, whatever budget a link suggests", () => {
  const start = defaultAllowanceForm(10_000, 180);
  assert.equal(start.perAction, 1_000);
  assert.equal(start.perMarket, 2_500);
  assert.equal(start.maxActionsPerDay, 50);
  assert.deepEqual(start.actions, ["STAKE", "QUICK_BET"]);
  assert.equal(defaultAllowanceForm().dailyBudget, 100);
  assert.equal(defaultAllowanceForm().days, 7);
});

test("agent allowance: half the ceiling or more, or more than 30 days, needs a second confirmation", () => {
  assert.equal(needsExtraConfirm(form, 10_000), false);
  assert.equal(needsExtraConfirm({ ...form, dailyBudget: 5_000 }, 10_000), true);
  assert.equal(needsExtraConfirm({ ...form, days: 31 }, 10_000), true);
});

test("agent allowance: selling or buying positions needs a price limit, sent as basis points", () => {
  assert.match(allowanceProblem({ ...form, actions: ["FILL_BUY"], minSellPrice: 0 }, 10_000) ?? "", /lowest price/);
  assert.match(allowanceProblem({ ...form, actions: ["FILL_SELL"], maxBuyPrice: 1.2 }, 10_000) ?? "", /highest price/);
  assert.equal(allowanceProblem({ ...form, actions: ["FILL_BUY", "PLACE_BUY"] }, 10_000), null);
  assert.match(allowanceSummary({ ...form, actions: ["PLACE_SELL"] }, "BNB Smart Chain", new Date("2027-01-19T12:00:00Z")), /sell only at 0.8 or more per unit/);
  assert.equal(priceBps(0.8), 8_000);
  assert.equal(priceBps(0.95), 9_500);
});
