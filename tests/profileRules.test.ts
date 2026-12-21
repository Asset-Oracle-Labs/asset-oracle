import test from "node:test";
import assert from "node:assert/strict";
import { codeProblem, displayName, isReservedName, suggestCode, timeLeft, usernameProblem } from "../src/utils/profileRules.ts";

test("usernames are 3 to 15 letters, numbers or underscores", () => {
  for (const good of ["chidi", "Chidi_K", "abc", "a".repeat(15)]) assert.equal(usernameProblem(good), null, good);
  for (const bad of ["", "ab", "a".repeat(16), "chidi k", "chidi-k", "_chidi", "chidi_", "chi__di", "0xabc"]) {
    assert.notEqual(usernameProblem(bad), null, bad);
  }
});

test("referral codes are 5 to 8 letters or numbers", () => {
  for (const good of ["CHIDI", "chidi24", "ABCDEFGH"]) assert.equal(codeProblem(good), null, good);
  for (const bad of ["", "ADA", "ABCD", "ABCDEFGHI", "CHI_DI", "CHI DI"]) assert.notEqual(codeProblem(bad), null, bad);
});

test("team-like names are refused, but the owner may use them as a username", () => {
  for (const name of ["admin", "Asset_Oracle", "official1", "support", "owner"]) assert.equal(isReservedName(name), true, name);
  for (const name of ["steam", "teamwork", "chidi", "dreazy"]) assert.equal(isReservedName(name), false, name);
  assert.notEqual(codeProblem("ADMIN1"), null);
  assert.equal(usernameProblem("Admin", true), null);
  assert.equal(usernameProblem("Dreazy"), null, "free for anyone");
  assert.equal(codeProblem("CHIDI"), null);
});

test("the code starts as the username's letters and numbers, in capitals, at most 8", () => {
  assert.equal(suggestCode("chidi_k"), "CHIDIK");
  assert.equal(suggestCode("chidi_okafor_24"), "CHIDIOKA");
  assert.equal(suggestCode("ada"), "", "too short to be a code");
});

test("leaderboards show just the username, else the short address", () => {
  assert.equal(displayName("chidi", "0x12ab…cd34"), "chidi");
  assert.equal(displayName(null, "0x12ab…cd34"), "0x12ab…cd34");
});

test("time left to add a referrer reads in whole days", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  assert.equal(timeLeft(new Date(now + 6.5 * 86_400_000).toISOString(), now), "6 days left");
  assert.equal(timeLeft(new Date(now + 1.2 * 86_400_000).toISOString(), now), "1 day left");
  assert.equal(timeLeft(new Date(now + 3_600_000).toISOString(), now), "less than a day left");
  assert.equal(timeLeft(new Date(now - 1).toISOString(), now), "");
  assert.equal(timeLeft(null, now), "");
});
