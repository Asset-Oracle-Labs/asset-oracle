import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Discover's motion (owner, 23 Dec 2026): odds strip, Spotlight stage, drifting rows. Discover only.
test("Spotlight plays the most active market of each category, in the categories' order", async () => {
  const { discoverSpotlight, DISCOVER_ACCENTS } = await import("../src/content/discover.ts");
  const slides = discoverSpotlight([
    { key: "crypto", label: "Crypto", markets: ["btc", "eth"] },
    { key: "sports", label: "Sports", markets: [] },
    { key: "economics", label: "Economics", markets: ["ngn"] },
    { key: "headlines", label: "Headline markets", markets: ["motd"] },
  ]);
  assert.deepEqual(slides.map((slide) => [slide.key, slide.market]), [["crypto", "btc"], ["economics", "ngn"]]);
  assert.equal(slides[0]!.accent, DISCOVER_ACCENTS.crypto);
});

test("neighbouring Discover rows drift in opposite directions", async () => {
  const { driftDirection } = await import("../src/content/discover.ts");
  assert.deepEqual([0, 1, 2, 3].map(driftDirection), ["left", "right", "left", "right"]);
});

test("a drifting row copies just enough cards to loop, and none when every card fits", async () => {
  const { driftCloneCount } = await import("../src/hooks/useDriftRow.ts");
  assert.equal(driftCloneCount(360, 3 * 312, 312, 3), 3);
  assert.equal(driftCloneCount(1200, 10 * 314, 314, 10), 5);
  assert.equal(driftCloneCount(1200, 2 * 314, 314, 2), 0);
  assert.equal(driftCloneCount(360, 300, 312, 1), 0);
});

test("only Discover moves: Home's rows stay still", () => {
  const discover = read("src/pages/DiscoverPage.tsx");
  assert.match(discover, /<DiscoverOddsStrip /);
  assert.match(discover, /<DiscoverSpotlight /);
  assert.match(discover, /drift=\{driftDirection\(index\)\}/);
  const home = read("src/pages/HomePage.tsx");
  assert.doesNotMatch(home, /drift=|DiscoverSpotlight|DiscoverOddsStrip/);
});

test("every Discover effect stops under reduce motion", () => {
  const css = read("src/pages/discoverMotion.css");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(read("src/hooks/useDriftRow.ts"), /prefersReducedMotion\(\)/);
});

test("Discover's category rows leave out single range levels; they show as their set in the Range row (owner, 27 Dec 2026)", async () => {
  const { discoverSections } = await import("../src/content/discover.ts");
  const level = { id: "r1", category: "Digital Assets", question: "Will BTC be above $108,000?", resolutionRule: { sourceId: "coingecko", query: { groupKey: "range:BTC:2026-12-28", coinId: "bitcoin" } } };
  const fx = { id: "r2", category: "Economics", question: "Will one US dollar buy more than 1,520 NGN?", resolutionRule: { sourceId: "exchangerate", query: { groupKey: "range:USD-NGN:2026-12-28" } } };
  const ids = discoverSections([level, fx] as never[]).flatMap((section) => section.markets.map((market: { id: string }) => market.id));
  assert.deepEqual(ids, []);
});
