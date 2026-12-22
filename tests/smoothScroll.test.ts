import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Smooth scrolling (owner's report, 21 Dec 2026): looping decorations may only fade (opacity) or move (transform),
// which the graphics chip does without redrawing the page. A loop that changes a shadow, a filter or a background
// makes a phone redraw the whole element on every frame (the Home banner dropped to a few frames a second).
const style = readFileSync("src/style.css", "utf8");
const css = (file: string) => readFileSync(file, "utf8");

function keyframes(source: string, name: string): string {
  const start = source.indexOf(`@keyframes ${name} {`);
  assert.ok(start >= 0, `@keyframes ${name} is missing`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`@keyframes ${name} is not closed`);
}

function onlyMoves(block: string): boolean {
  const props = [...block.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
  return props.length > 0 && props.every((prop) => prop === "opacity" || prop === "transform");
}

test("the Home banner's glow loops only fade or move finished layers", () => {
  for (const name of ["ao-panel-breathe", "ao-panel-rest", "ao-eyebrow-shimmer", "ao-hero-glow"]) {
    assert.ok(onlyMoves(keyframes(style, name)), `${name} must animate only opacity or transform`);
  }
  // The breathing edge sits on its own layers behind the banner, not on the banner.
  assert.match(style, /\.hero-breathe::after \{[^}]*animation: ao-panel-breathe/);
  assert.match(style, /\.hero-breathe::before \{[^}]*animation: ao-panel-rest/);
  assert.doesNotMatch(style, /\n\.hero \{[^}]*animation: ao-panel-breathe/);
  assert.match(readFileSync("src/pages/HomePage.tsx", "utf8"), /<span className="hero-breathe"[^>]*\/>\s*<section className="hero"/);
  // The two drop-shadow loops nobody could see stay still.
  assert.match(css("src/motion.css"), /\.hero::after,\s*\.globe-halo \{[^}]*animation: none;/);
  // The headline glow is drawn on a copy of the words, so the words themselves never animate.
  assert.match(style, /\.hero h1 span::after \{[^}]*content: attr\(data-glow\)/);
  assert.match(readFileSync("src/pages/HomePage.tsx", "utf8"), /data-glow=\{first\}/);
});

test("the live dot and the hot Right now card pulse on their own layer", () => {
  assert.ok(onlyMoves(keyframes(style, "market-spotlight-pulse")));
  assert.ok(onlyMoves(keyframes(css("src/components/RightNowRail.css"), "right-now-glow")));
});

test("card rings turn a wrapper, so their glow is drawn once", () => {
  assert.match(css("src/components/CommunityBanner.css"), /\.community-banner-ring-turn \{[^}]*animation: community-ring-turn/);
  assert.doesNotMatch(css("src/components/CommunityBanner.css"), /\.community-banner-ring \{[^}]*animation:/);
  assert.match(css("src/components/AppFlowBanner.css"), /\.app-flow-ring-turn \{[^}]*animation: app-flow-ring-turn/);
  assert.doesNotMatch(css("src/components/AppFlowBanner.css"), /\.app-flow-ring \{[^}]*animation:/);
});

test("no blur is worked out behind nearly solid layers that move or sit over a scrolling page", () => {
  const motion = css("src/motion.css");
  assert.match(motion, /\.globe-category \{\s*-webkit-backdrop-filter: none;\s*backdrop-filter: none;/);
  assert.match(motion, /@media \(max-width: 860px\) \{\s*\.header \{\s*-webkit-backdrop-filter: none;\s*backdrop-filter: none;/);
  assert.doesNotMatch(css("src/components/CommunityBanner.css"), /\.community-banner-closes \{[^}]*backdrop-filter/);
});

test("the globe's glow is drawn once behind it, not as a filter over the turning globe", () => {
  assert.doesNotMatch(style, /\.hero-globe \{[^}]*filter: drop-shadow/);
  assert.match(style, /\.globe-glow \{[^}]*box-shadow: 0 14px 40px/);
  assert.match(readFileSync("src/pages/HomePage.tsx", "utf8"), /<span className="globe-glow"><\/span>/);
});

test("a live update re-checks only the card it happened in", () => {
  const fit = readFileSync("src/hooks/useFitCards.ts", "utf8");
  assert.match(fit, /const cards = cardsTouchedBy\(records\)/);
  assert.match(fit, /!sameWords\(card\)/);
});

test("the sideways Markets row draws more cards as the swipe nears them, and small batches otherwise", () => {
  const hook = readFileSync("src/hooks/useProgressiveCount.ts", "utf8");
  assert.match(hook, /const BACKGROUND_STEP = 12;/);
  assert.match(hook, /rowElement\?\.addEventListener\("scroll", onRowScroll, \{ passive: true \}\)/);
  assert.match(readFileSync("src/pages/MarketsPage.tsx", "utf8"), /useProgressiveCount\(gridItems\.length, listKey, \{ row: gridRow \}\)/);
});
