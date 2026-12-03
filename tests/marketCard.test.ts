import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryLine, formatClosesIn, removalLine, sourceName } from "../src/utils/marketCard.ts";

const NOW = Date.parse("2026-11-16T12:00:00.000Z");

test("formatClosesIn shows days and hours when more than a day away", () => {
  assert.equal(formatClosesIn("2026-11-18T17:30:00.000Z", NOW), "Closes in 2d 5h");
});

test("formatClosesIn shows hours and minutes within a day", () => {
  assert.equal(formatClosesIn("2026-11-16T17:10:00.000Z", NOW), "Closes in 5h 10m");
});

test("formatClosesIn shows minutes within the hour", () => {
  assert.equal(formatClosesIn("2026-11-16T12:40:00.000Z", NOW), "Closes in 40m");
});

test("formatClosesIn says Closed once the time has passed", () => {
  assert.equal(formatClosesIn("2026-11-16T11:59:00.000Z", NOW), "Closed");
  assert.equal(formatClosesIn("2026-11-16T12:00:00.000Z", NOW), "Closed");
});

test("formatClosesIn handles a missing or invalid closing time", () => {
  assert.equal(formatClosesIn(undefined, NOW), "Closing time unavailable");
  assert.equal(formatClosesIn("not a date", NOW), "Closing time unavailable");
});

test("sourceName maps provider ids to readable names", () => {
  assert.equal(sourceName("coingecko"), "CoinGecko");
  assert.equal(sourceName("defillama"), "DeFiLlama");
  assert.equal(sourceName("exchangerate"), "ExchangeRate-API");
  assert.equal(sourceName("football-data"), "football-data");
  assert.equal(sourceName("api-nba"), "API-NBA");
  assert.equal(sourceName(" FRED "), "FRED");
  assert.equal(sourceName("something-else"), "");
  assert.equal(sourceName(undefined), "");
});

test("categoryLine adds the sport for sports markets", () => {
  assert.equal(categoryLine("Sports", "football"), "SPORTS · FOOTBALL");
  assert.equal(categoryLine("Sports", "basketball"), "SPORTS · BASKETBALL");
  assert.equal(categoryLine("Economics", null), "ECONOMICS");
  assert.equal(categoryLine("RWA", null), "RWA");
});

test("removalLine counts down 30 days from the decision and is empty for running markets", () => {
  const DAY = 86_400_000;
  assert.equal(removalLine(null, NOW), null);
  assert.equal(removalLine(NOW - 7 * DAY, NOW), "Leaves the site in 23 days (9 Dec)");
  assert.equal(removalLine(NOW - 29 * DAY, NOW), "Leaves the site tomorrow (17 Nov)");
  assert.equal(removalLine(NOW - 31 * DAY, NOW), "Leaving the site today");
});
