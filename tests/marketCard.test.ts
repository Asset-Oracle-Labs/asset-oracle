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
  assert.equal(categoryLine("Sports", "football"), "SPORTS · SOCCER");
  assert.equal(categoryLine("Sports", "basketball"), "SPORTS · BASKETBALL");
  assert.equal(categoryLine("Economics", null), "ECONOMICS");
  assert.equal(categoryLine("RWA", null), "RWA");
});

test("removalLine counts down 7 days from the close of a finished market and is empty for running markets", () => {
  const DAY = 86_400_000;
  const closed = (days: number) => new Date(NOW - days * DAY).toISOString();
  assert.equal(removalLine(null, closed(2), NOW), null);
  assert.equal(removalLine(NOW - DAY, closed(2), NOW), "Leaves the lists in 5 days (21 Nov)");
  assert.equal(removalLine(NOW, closed(6), NOW), "Leaves the lists tomorrow (17 Nov)");
  assert.equal(removalLine(NOW, closed(8), NOW), "Leaving the lists today");
  // Calendar days: leaving later today says today, leaving early tomorrow says tomorrow.
  assert.equal(removalLine(NOW, new Date(NOW - 7 * DAY + 6 * 3_600_000).toISOString(), NOW), "Leaving the lists today");
  assert.equal(removalLine(NOW, new Date(NOW - 6 * DAY - 6 * 3_600_000).toISOString(), NOW), "Leaves the lists tomorrow (17 Nov)");
  // With no readable close time, it counts from the decision.
  assert.equal(removalLine(NOW - 2 * DAY, null, NOW), "Leaves the lists in 5 days (21 Nov)");
});

test("card looks: Prism for picture banners, Teal-to-amber for Economics, Vault for RWA (owner, 22 Dec 2026)", async () => {
  const { cardLookOf } = await import("../src/utils/marketCard.ts");
  assert.equal(cardLookOf("Economics", false), "economics");
  assert.equal(cardLookOf("RWA", false), "rwa");
  assert.equal(cardLookOf("Real World Assets", false), "rwa");
  assert.equal(cardLookOf("Regional", true), "community");
  assert.equal(cardLookOf("Economics", true), "community");
  assert.equal(cardLookOf("Sports", false), null);
  assert.equal(cardLookOf("Digital Assets", false), null);
});

test("card looks stylesheet stays out of the generated light theme and sets both themes", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("src/marketCardLooks.css", "utf8");
  for (const look of ["economics", "rwa", "community"]) {
    assert.match(css, new RegExp(`\\.market-card\\[data-look="${look}"\\] \\{`));
    assert.match(css, new RegExp(`:root\\[data-theme="light"\\] \\.market-card\\[data-look="${look}"\\] \\{`));
  }
  assert.doesNotMatch(readFileSync("src/theme-light.css", "utf8"), /data-look/);
});
