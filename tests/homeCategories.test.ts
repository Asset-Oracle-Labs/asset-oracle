import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME_CATEGORIES, marketsInHomeCategory } from "../src/content/homeCategories.ts";

// Home's category row (owner, 22 Dec 2026).
const market = (category: string, sourceId = "", extra: Record<string, unknown> = {}) =>
  ({ question: `${category} ${sourceId}`, category, resolutionRule: { sourceId, query: extra } });

test("the Home category row lists the owner's eight categories in order", () => {
  assert.deepEqual(HOME_CATEGORIES.map((category) => category.label), ["Live", "Crypto", "Sports", "RWA", "Economics", "Culture", "Weather", "Community"]);
});

test("each Home category shows its own markets, and Live shows them all", () => {
  const markets = [
    market("Digital Assets", "coingecko"),
    market("Sports", "football-data"),
    market("RWA", "rwa-pipe"),
    market("Economics", "fred"),
    market("Regional", "wikipedia"),
    market("Regional", "open-meteo", { kind: "temperature_2m_max" }),
    market("Regional", "open-meteo", { kind: "pm2_5" }),
    market("Regional", "human-validation"),
  ];
  const labels = (key: Parameters<typeof marketsInHomeCategory>[1]) => marketsInHomeCategory(markets, key).map((item) => item.question);
  assert.equal(labels("live").length, markets.length);
  assert.deepEqual(labels("crypto"), ["Digital Assets coingecko"]);
  assert.deepEqual(labels("sports"), ["Sports football-data"]);
  assert.deepEqual(labels("rwa"), ["RWA rwa-pipe"]);
  assert.deepEqual(labels("economics"), ["Economics fred"]);
  assert.deepEqual(labels("culture"), ["Regional wikipedia"]);
  assert.deepEqual(labels("weather"), ["Regional open-meteo"]);
  assert.deepEqual(labels("community"), ["Regional human-validation"]);
});

test("the bottom menu bar is gone: the top-right menu is the only phone menu", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /BottomNav/);
  assert.doesNotMatch(readFileSync("src/components/Nav.tsx", "utf8"), /bottom-navigation/);
  // The menu button opens the same list of pages the bar used to show.
  assert.match(readFileSync("src/components/Header.tsx", "utf8"), /<MobileNav\s+items=\{navItems\}/);
});
