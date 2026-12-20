import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AGENT_ACTIONS, LAUNCH_DAILY_CEILING_USDT, actionMask, actionsIn, allowanceProblem, allowanceSummary, allowanceWarnings, type AllowanceForm,
} from "../src/config/agentAllowance.ts";

const form: AllowanceForm = { dailyBudget: 2_000, perAction: 500, perMarket: 1_000, days: 30, maxActionsPerDay: 1_440, actions: ["STAKE", "QUICK_BET"] };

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
