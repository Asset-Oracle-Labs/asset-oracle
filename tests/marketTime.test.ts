import { test } from "node:test";
import assert from "node:assert/strict";
import { toIsoDate, toLocalDateTime } from "../src/utils/marketTime.ts";

// Market times are entered as Africa/Lagos (WAT, UTC+1) wall-clock time,
// whatever the user's device timezone is.

test("toIsoDate converts WAT wall-clock time to UTC", () => {
  assert.equal(toIsoDate("2026-11-15T09:00"), "2026-11-15T08:00:00.000Z");
});

test("toIsoDate handles WAT times that fall on the previous UTC day", () => {
  assert.equal(toIsoDate("2026-01-01T00:30"), "2025-12-31T23:30:00.000Z");
});

test("toLocalDateTime renders a UTC instant as WAT wall-clock time", () => {
  assert.equal(toLocalDateTime("2026-11-15T08:00:00.000Z"), "2026-11-15T09:00");
});

test("toLocalDateTime and toIsoDate round-trip", () => {
  const input = "2026-12-24T18:45";
  assert.equal(toLocalDateTime(toIsoDate(input)), input);
});

test("toLocalDateTime returns an empty string for invalid dates", () => {
  assert.equal(toLocalDateTime("not a date"), "");
});
