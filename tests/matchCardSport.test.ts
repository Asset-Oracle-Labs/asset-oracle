import { strict as assert } from "node:assert";
import { test } from "node:test";
import { cardAsMarket, sportTabOfCard } from "../src/utils/matchCardSport.ts";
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
