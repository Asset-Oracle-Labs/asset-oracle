import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Crypto's tabs fit side by side on a phone and spread edge to edge (owner, 24 Dec 2026).
test("Crypto's tabs fit side by side on a phone and spread edge to edge", () => {
  assert.match(read("src/pages/HomePage.tsx"), /home-subcategory-strip--\$\{category\.key\}/);
  const css = read("src/pages/homeCategories.css");
  assert.match(css, /@media \(max-width: 768px\) \{\n  \.home-subcategory \{ flex: 1 0 auto;/);
  assert.match(css, /\.home-subcategory-strip--crypto \.home-subcategory \{ padding: 6px 7px; font-size: 12px; \}/);
});

// The moving tab rows were taken off again (owner, 24 Dec 2026): long rows are a plain swipe once more.
test("tab rows no longer move on their own", () => {
  assert.doesNotMatch(read("src/main.tsx"), /tabRowMarquee/);
  assert.doesNotMatch(read("src/compactCards.css"), /data-tab-marquee|marquee-shift/);
});
