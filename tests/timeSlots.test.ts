import assert from "node:assert/strict";
import { groupBySlot, slotOf, placeDeadline } from "../src/utils/timeSlots.ts";
import { test } from "node:test";

test("deadlines are grouped into six 4-hour Lagos windows, overdue first", () => {
  const lagos = (iso: string) => Date.parse(iso + "+01:00");
  assert.equal(slotOf(lagos("2026-11-19T00:00:00")), 0);
  assert.equal(slotOf(lagos("2026-11-19T03:59:59")), 0);
  assert.equal(slotOf(lagos("2026-11-19T08:00:00")), 2);
  assert.equal(slotOf(lagos("2026-11-19T23:59:00")), 5);
  const now = lagos("2026-11-19T16:40:00");
  assert.deepEqual(placeDeadline(lagos("2026-11-19T16:00:00"), now), { overdue: true });
  assert.deepEqual(placeDeadline(lagos("2026-11-19T21:00:00"), now), { overdue: false, day: "today", slot: 5 });
  assert.deepEqual(placeDeadline(lagos("2026-11-20T01:00:00"), now), { overdue: false, day: "tomorrow", slot: 0 });
  assert.equal(placeDeadline(lagos("2026-11-22T10:00:00"), now).overdue === false && (placeDeadline(lagos("2026-11-22T10:00:00"), now) as any).day, "later");
  const items = [lagos("2026-11-19T19:00:00"), lagos("2026-11-19T17:00:00"), lagos("2026-11-19T10:00:00"), lagos("2026-11-20T09:00:00"), NaN];
  const g = groupBySlot(items, (x) => x, now, "today", 4);
  assert.deepEqual(g.overdue, [lagos("2026-11-19T10:00:00")]);
  assert.deepEqual(g.shown, [lagos("2026-11-19T17:00:00"), lagos("2026-11-19T19:00:00")]);
  assert.deepEqual(g.counts.today, [0,0,0,0,2,0]);
  assert.deepEqual(g.counts.tomorrow, [0,0,2,0,0,0].map((v,i)=> i===2?1:0));
  assert.equal(g.later, 1);
  assert.equal(groupBySlot(items, (x) => x, now, "today", null).shown.length, 2);
});
