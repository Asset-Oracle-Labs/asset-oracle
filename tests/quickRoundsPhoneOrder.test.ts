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
  assert.match(phone, /\.qr-live > \.qr-chart-toggle \{ order: 2; \}/);
  assert.match(phone, /\.qr-main > \.qr-chart \{ order: 3; \}/);
  // Computers keep the ticket beside the chart.
  assert.match(css, /@media \(min-width: 900px\) \{\n {2}\.qr-live \{ grid-template-columns: minmax\(0, 1fr\) minmax\(320px, 400px\);/);
});

test("the chart's explanation is folded under How to read this chart", () => {
  const panel = read("src/components/QuickRoundsPanel.tsx");
  const fold = panel.slice(panel.indexOf('<details className="qr-chart-help">'), panel.indexOf("</details>"));
  assert.match(fold, /<summary>How to read this chart<\/summary>/);
  assert.match(fold, /Amber lines: each round's entry price/);
});

// Owner, 29 Dec 2026: phones should look like the preview, with four coins and More, and the chart behind a button.
test("on phones the rounds row and the chart open from Show live chart", () => {
  const css = read("src/components/QuickRoundsPanel.css");
  const phone = css.slice(css.indexOf("@media (max-width: 899px) {"));
  assert.match(phone, /\.qr-live:not\(\.is-chart-open\) > \.qr-main > \.qr-rounds,\n {2}\.qr-live:not\(\.is-chart-open\) > \.qr-main > \.qr-chart \{ display: none; \}/);
  assert.match(css, /@media \(min-width: 900px\) \{\n {2}\.qr-chart-toggle, \.qr-assets-more \{ display: none !important; \}/);
  const panel = read("src/components/QuickRoundsPanel.tsx");
  assert.match(panel, /const \[chartOpen, setChartOpen\] = useState\(false\);/);
  assert.match(panel, /\{chartOpen \? "Hide live chart" : "Show live chart"\}/);
});

test("on phones the coin picker shows four coins and More", () => {
  const css = read("src/components/QuickRoundsPanel.css");
  const phone = css.slice(css.indexOf("@media (max-width: 899px) {"));
  assert.match(phone, /\.qr-assets:not\(\.is-open\) > \.qr-asset-extra \{ display: none; \}/);
  const panel = read("src/components/QuickRoundsPanel.tsx");
  assert.match(panel, /const PHONE_COINS = 4;/);
  assert.match(panel, /\{moreCoins \? "Less" : "More"\}/);
  // The picked coin is never hidden.
  assert.match(panel, /index !== pickedIndex/);
});
