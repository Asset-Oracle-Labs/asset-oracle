import { test } from "node:test";
import assert from "node:assert/strict";
import { splitValidationRows, validationStage, type ValidationQuestion, type ValidationRow } from "../src/utils/ownerValidation.ts";

const now = Date.parse("2026-12-13T12:00:00Z");
const daysAgo = (days: number) => BigInt(Math.floor((now - days * 86_400_000) / 1000));
const question = (status: number): ValidationQuestion => ({ status, outcome: 0, challengedOutcome: 0, proposedAt: 0n, challengePeriod: 0n, askedAt: 0n, disputeFiledAt: 0n });
function row(id: number, marketStatus: number, closedDaysAgo: number, questionStatus: number | null): ValidationRow {
  const market = { id: BigInt(id), question: `Q${id}`, closeTime: daysAgo(closedDaysAgo), status: marketStatus };
  const q = questionStatus === null ? null : question(questionStatus);
  return { market, questionId: q ? BigInt(id) : 0n, question: q, stage: validationStage(market, q) };
}

test("Votes keeps unsettled markets from the last 7 days, whatever their voting stage", () => {
  const rows = [
    row(1, 1, 1, null), // not sent to Verify yet
    row(2, 1, 2, 1),    // voting, fewer than 3 matching votes
    row(3, 1, 3, 2),    // 3 of 5 agreed, challenge window running
    row(4, 1, 4, 4),    // decided, waiting to be settled
    row(5, 1, 8, 1),    // older than 7 days: off the Votes page
  ];
  assert.deepEqual(splitValidationRows(rows, now).votes.map((r) => Number(r.market.id)), [4, 3, 2, 1]);
});

test("settled or refunded markets leave both pages", () => {
  const rows = [row(1, 3, 1, 4), row(2, 4, 1, 4), row(3, 5, 1, null), row(4, 3, 1, 3)];
  const split = splitValidationRows(rows, now);
  assert.equal(split.votes.length, 0);
  assert.equal(split.disputes.length, 0);
});

test("Disputes keeps every unsettled dispute, however old, and only there", () => {
  const rows = [row(1, 1, 20, 3), row(2, 2, 2, 4), row(3, 6, 1, null), row(4, 1, 1, 1)];
  const split = splitValidationRows(rows, now);
  assert.deepEqual(split.disputes.map((r) => Number(r.market.id)), [1, 2, 3]);
  assert.deepEqual(split.votes.map((r) => Number(r.market.id)), [4]);
});

test("Stuck or late: open past close, closed past the result time, latest first; settled and not-yet-due left out", async () => {
  const { lateMarkets, lateFor, LATE_STAGE_LABEL } = await import("../src/utils/ownerValidation.ts");
  const hoursAgo = (hours: number) => BigInt(Math.floor((now - hours * 3_600_000) / 1000));
  const open = [
    { id: 10n, question: "Open, closed on time 3 h ago", closeTime: hoursAgo(3), status: 0 },
    { id: 11n, question: "Open, closes later", closeTime: hoursAgo(-2), status: 0 },
    { id: 12n, question: "Open, 5 min past close", closeTime: BigInt(Math.floor((now - 5 * 60_000) / 1000)), status: 0 },
  ];
  const rows = [
    row(1, 1, 2, 1), // voting, result due 1 day ago
    row(2, 1, 1, null), // not sent, result due in 10 hours
    row(3, 6, 4, null), // arbitration, no result time known: late from close
    row(4, 3, 9, 4), // settled
  ];
  const resultTimes = {
    "1": new Date(now - 86_400_000).toISOString(),
    "2": new Date(now + 10 * 3_600_000).toISOString(),
  };
  const late = lateMarkets(open, rows, resultTimes, now);
  assert.deepEqual(late.map((r) => Number(r.market.id)), [3, 1, 10]);
  assert.deepEqual(late.map((r) => r.stage), ["disputed", "voting", "not-closed"]);
  assert.deepEqual(late.map((r) => r.dueFrom), ["close", "result", "close"]);
  assert.equal(LATE_STAGE_LABEL[late[1].stage], "Waiting on votes");
  assert.equal(lateFor(late[1].lateMs), "1 day");
  assert.equal(lateFor(3 * 3_600_000 + 20 * 60_000), "3 h 20 min");
  assert.equal(lateFor(45 * 60_000), "45 min");
  assert.equal(lateFor(2 * 86_400_000 + 4 * 3_600_000), "2 days 4 h");
});
