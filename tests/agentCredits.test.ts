import assert from "node:assert/strict";
import { test } from "node:test";
import { packFromSearch, priceLines } from "../src/utils/agentCredits.ts";

const packs = [{ amount: "1" }, { amount: "5" }, { amount: "25" }, { amount: "100" }];

test("an agent's link preselects a pack only when it is on sale", () => {
  assert.equal(packFromSearch("?credits=5&via=agent", packs), "5");
  assert.equal(packFromSearch("?credits=7", packs), null);
  assert.equal(packFromSearch("?via=agent", packs), null);
  assert.equal(packFromSearch("", packs), null);
});

test("price lines go cheapest first and skip empty tiers", () => {
  const lines = priceLines({
    premium: { amount: "0.01", tools: ["get_track_record"] },
    light: { amount: "0.001", tools: ["get_points", "get_practice"] },
    standard: { amount: "0.005", tools: [] },
  }, "USDT");
  assert.deepEqual(lines, ["0.001 USDT a call: get_points, get_practice", "0.01 USDT a call: get_track_record"]);
});
