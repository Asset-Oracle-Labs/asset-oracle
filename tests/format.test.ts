import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryLabel, categorySymbol, formatDate } from "../src/utils/format.ts";

test("categoryLabel shows Crypto markets as Digital Assets", () => {
  assert.equal(categoryLabel("Crypto"), "DIGITAL ASSETS");
  assert.equal(categoryLabel("Regional"), "REGIONAL & GLOBAL");
});

test("categoryLabel upper-cases unknown categories", () => {
  assert.equal(categoryLabel("weather"), "WEATHER");
});

test("categorySymbol falls back to AO", () => {
  assert.equal(categorySymbol("Sports"), "SP");
  assert.equal(categorySymbol("unknown"), "AO");
});

test("formatDate keeps date-only values on the same calendar day", () => {
  const formatted = formatDate("2026-11-15");
  assert.match(formatted, /15/);
  assert.match(formatted, /2026/);
});

test("formatDate reports invalid input", () => {
  assert.equal(formatDate("not a date"), "Date unavailable");
});
