import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Tester feedback (29 Dec 2026): on a phone, UP and DOWN sat about three screens down, under the chart and its long
// explanation.
const read = (path: string) => readFileSync(path, "utf8");

test("on phones the ticket with UP and DOWN comes before the chart", () => {
  const css = read("src/components/QuickRoundsPanel.css");
  const phone = css.slice(css.indexOf("@media (max-width: 899px) {"));
  assert.match(phone, /\.qr-main \{ display: contents; \}/);
  assert.match(phone, /\.qr-live > \.qr-side \{ order: 1; \}/);
  assert.match(phone, /\.qr-main > \.qr-chart \{ order: 2; \}/);
  // Computers keep the ticket beside the chart.
  assert.match(css, /@media \(min-width: 900px\) \{\n {2}\.qr-live \{ grid-template-columns: minmax\(0, 1fr\) minmax\(320px, 400px\);/);
});

test("the chart's explanation is folded under How to read this chart", () => {
  const panel = read("src/components/QuickRoundsPanel.tsx");
  const fold = panel.slice(panel.indexOf('<details className="qr-chart-help">'), panel.indexOf("</details>"));
  assert.match(fold, /<summary>How to read this chart<\/summary>/);
  assert.match(fold, /Amber lines: each round's entry price/);
});
