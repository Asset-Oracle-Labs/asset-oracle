import { test } from "node:test";
import assert from "node:assert/strict";
import { nameInitials } from "../src/utils/initials.ts";
import { appInitials } from "../src/utils/appFlow.ts";

test("a missing picture shows the first letter of each word of the name, in capitals (owner, 19 Dec 2026)", () => {
  assert.equal(nameInitials("Cardiff Rugby"), "CR");
  assert.equal(nameInitials("Newcastle Red Bulls"), "NRB");
  assert.equal(nameInitials("Dragons"), "D");
  assert.equal(nameInitials("bulls"), "B");
  assert.equal(nameInitials("Brighton & Hove Albion"), "BHA");
  assert.equal(nameInitials("Saint-Étienne"), "SÉ");
  assert.equal(nameInitials("Wolverhampton Wanderers Football Club"), "WWF");
  assert.equal(nameInitials("  Ulster  "), "U");
  assert.equal(nameInitials("76ers"), "7");
  assert.equal(nameInitials("Bitcoin → Ether", 2), "BE");
  assert.equal(nameInitials(""), "?");
  assert.equal(nameInitials("—"), "?");
});

test("app banners use the same initials", () => {
  assert.equal(appInitials("Grey Finance"), "GF");
  assert.equal(appInitials("Spenda"), "S");
});

test("a logo the server found missing is dropped from the match card, so the initials show (rugby, 19 Dec 2026)", async () => {
  const { groupByMatch, usableCrest } = await import("../src/utils/matchCards.ts");
  const missing = "https://media.api-sports.io/rugby/teams/611.png";
  const rule = (metric: string) => ({
    sourceId: "api-rugby", metric, targetValue: 0,
    query: { matchId: 7, homeTeam: "Cardiff Rugby", awayTeam: "Dragons", homeCrest: missing, awayCrest: "https://media.api-sports.io/rugby/teams/396.png" },
  });
  const markets = [
    { id: "a", question: "Will Cardiff Rugby beat Dragons?", closesAt: "2026-12-19T14:55:00Z", sport: "rugby", resolutionRule: rule("winner_margin"), missingLogos: [missing] },
    { id: "b", question: "Who will lead at half-time?", closesAt: "2026-12-19T14:55:00Z", sport: "rugby", resolutionRule: rule("ht_margin") },
  ];
  const [group] = groupByMatch(markets).groups;
  assert.equal(group.homeCrest, null);
  assert.equal(group.awayCrest, "https://media.api-sports.io/rugby/teams/396.png");
  assert.equal(nameInitials(group.home), "CR");
  assert.equal(usableCrest(" ", null), null);
  assert.equal(usableCrest("https://x/1.png", ["https://x/2.png"]), "https://x/1.png");
});
