import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cardsSwitchedOn, railCards, withoutReplaced } from "../src/utils/matchCardSport.ts";

const oldGame = { id: "1", resolutionRule: { sourceId: "football-data" } };
const nba = { id: "2", resolutionRule: { sourceId: "api-nba" } };
const gold = { id: "3", resolutionRule: { sourceId: "metals" } };

test("while match cards are on, old single game markets leave Trending, Live and Discover", () => {
  assert.deepEqual(withoutReplaced([oldGame, nba, gold], true).map((m) => m.id), ["3"]);
  assert.deepEqual(withoutReplaced([oldGame, nba, gold], false).map((m) => m.id), ["1", "2", "3"], "nothing changes while cards are off");
});

test("match cards go in Live, and in Trending once staked; never in the closed-market tabs", () => {
  const cards = [{ id: "a" }, { id: "b" }];
  const staked = (card: { id: string }) => card.id === "b";
  assert.deepEqual(railCards("live", cards, staked).map((c) => c.id), ["a", "b"]);
  assert.deepEqual(railCards("trending", cards, staked).map((c) => c.id), ["b"]);
  for (const tab of ["ended", "disputed", "refunded", "settled"]) assert.deepEqual(railCards(tab, cards, staked), []);
});

test("while the card list loads, cards count as on, so old game markets don't flash up", () => {
  assert.equal(cardsSwitchedOn({ isPending: true, fetchStatus: "fetching" }), true);
  assert.equal(cardsSwitchedOn({ isPending: true, fetchStatus: "idle" }), false, "a network with cards off never fetches");
  assert.equal(cardsSwitchedOn({ data: { enabled: false }, isPending: false, fetchStatus: "idle" }), false);
  assert.equal(cardsSwitchedOn({ data: { enabled: true }, isPending: false, fetchStatus: "idle" }), true);
});
