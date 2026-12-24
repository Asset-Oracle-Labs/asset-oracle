import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Tab rows that move on their own (owner, 24 Dec 2026).
test("a tab row moves only when its tabs are wider than the screen", async () => {
  const { tabsOverflow } = await import("../src/ui/tabRowMarquee.ts");
  assert.equal(tabsOverflow(520, 366), true);
  assert.equal(tabsOverflow(366, 366), false, "tabs stretched to fill the row fit");
  assert.equal(tabsOverflow(367, 366), false, "a pixel of rounding is not overflow");
  assert.equal(tabsOverflow(300, 0), false, "a hidden row never moves");
});

test("the loop wraps round one lap in both directions", async () => {
  const { wrapPosition } = await import("../src/ui/tabRowMarquee.ts");
  assert.equal(wrapPosition(410, 400), 10);
  assert.equal(wrapPosition(-5, 400), 395);
  assert.equal(wrapPosition(120, 400), 120);
  assert.equal(wrapPosition(120, 0), 120, "no lap: left as it is");
});

test("every kind of tab row on the site is covered", async () => {
  const { TAB_ROW_SELECTORS } = await import("../src/ui/tabRowMarquee.ts");
  for (const row of ["[role='tablist']", ".responsive-section-tabs-row", ".home-category-strip", ".home-rail-tabs", ".qr-assets", ".qr-tabs", ".qr-rounds", ".admin-section-nav:not(.admin-section-select)", ".pf-filter-chips", ".market-tab-chips"]) {
    assert.ok((TAB_ROW_SELECTORS as readonly string[]).includes(row), row);
  }
  // Rows of market cards and the stats strip are not tab rows.
  assert.ok(!(TAB_ROW_SELECTORS as readonly string[]).some((row) => /market-grid|home-stats-strip|closing-soon/.test(row)));
});

test("the motion starts with the app, holds for less motion, and turns snapping off while it runs", () => {
  assert.match(read("src/main.tsx"), /installTabRowMarquee\(\);/);
  const source = read("src/ui/tabRowMarquee.ts");
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /aria-hidden/);
  assert.match(read("src/compactCards.css"), /\.tab-marquee\.tab-marquee \{ scroll-snap-type: none !important; scroll-behavior: auto !important; \}/);
});

test("Crypto's tabs fit side by side on a phone and spread edge to edge", () => {
  assert.match(read("src/pages/HomePage.tsx"), /home-subcategory-strip--\$\{category\.key\}/);
  const css = read("src/pages/homeCategories.css");
  assert.match(css, /@media \(max-width: 768px\) \{\n  \.home-subcategory \{ flex: 1 0 auto;/);
  assert.match(css, /\.home-subcategory-strip--crypto \.home-subcategory \{ padding: 6px 7px; font-size: 12px; \}/);
});
