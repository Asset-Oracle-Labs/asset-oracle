import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cardAsMarket, replacedByCards, sameGame, sameTeam, sportTabOfCard } from "../src/utils/matchCardSport.ts";
import { soccerCompetitionOf } from "../src/content/homeCategories.ts";

test("each match card sits under its own sport tab", () => {
  assert.equal(sportTabOfCard({ sport: "football" }), "soccer");
  assert.equal(sportTabOfCard({ sport: "nba" }), "basketball");
  assert.equal(sportTabOfCard({ sport: "ncaab" }), "basketball");
  assert.equal(sportTabOfCard({ sport: "nfl" }), "nfl");
  assert.equal(sportTabOfCard({ sport: "nhl" }), "hockey");
});

test("a soccer card lands under its competition tab", () => {
  const card = { sport: "football", title: "Aston Villa v Leeds United (Premier League)", competition: "Premier League", home: "Aston Villa", away: "Leeds United" };
  const pl = soccerCompetitionOf(cardAsMarket(card));
  assert.notEqual(pl, "other");
  assert.equal(soccerCompetitionOf(cardAsMarket({ ...card, competition: null })), "other");
});

test("a single market's game matches its card even when the team names differ in length", () => {
  assert.equal(sameGame("Rockets", "Thunder", "Houston Rockets", "Oklahoma City Thunder"), true);
  assert.equal(sameGame("Brighton Hove", "Fulham", "brighton  hove", "Fulham"), true);
  assert.equal(sameGame("Crystal Palace", "Arsenal", "Coventry City", "Chelsea"), false);
  assert.equal(sameGame("Thunder", "Rockets", "Houston Rockets", "Oklahoma City Thunder"), false, "home and away must line up");
  assert.equal(sameTeam("City", "Manchester City"), true);
  assert.equal(sameTeam("", "Arsenal"), false);
});

test("the old single game markets that match cards replaced are recognised by their provider", () => {
  assert.equal(replacedByCards({ resolutionRule: { sourceId: "football-data" } }), true);
  assert.equal(replacedByCards({ resolutionRule: { sourceId: "api-nba" } }), true);
  assert.equal(replacedByCards({ resolutionRule: { sourceId: "coingecko" } }), false);
  assert.equal(replacedByCards({ resolutionRule: null }), false);
  assert.equal(replacedByCards({}), false);
});
