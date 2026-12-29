import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Tester feedback (29 Dec 2026): on a computer the phone bar is hidden, and signed out the header held only the logo and
// Connect wallet, so Discover, Search and Portfolio were reachable only from the footer.
const read = (path: string) => readFileSync(path, "utf8");

test("the header shows the phone bar's five places on a computer, outside a workspace", () => {
  const header = read("src/components/Header.tsx");
  assert.match(header, /className="desktop-navigation header-page-links" aria-label="Pages"/);
  assert.match(header, /BOTTOM_BAR_ITEMS\.map/);
  assert.match(header, /key === "Fund" \? onFund\?\.\(\) : onNavigate\(key\)/);
  const app = read("src/App.tsx");
  assert.match(app, /showPageLinks=\{!workspace\}/);
  assert.match(app, /onFund=\{\(\) => setFundOpen\(true\)\}\n {6}\/>/);
});

test("the header's page links give way to the bottom bar on phones", () => {
  const css = read("src/components/BottomBar.css");
  const phone = css.slice(css.indexOf("@media (max-width: 900px)"));
  assert.match(phone, /\.header-page-links \{\n {4}display: none !important;/);
});

test("on wide screens the header's page links sit on the logo's row", () => {
  const css = read("src/components/BottomBar.css");
  const wide = css.slice(css.indexOf("@media (min-width: 1100px) {"));
  assert.match(wide, /\.header > nav\.header-page-links \{\n {4}order: 2;/);
  assert.match(wide, /\.header > \.header-actions \{\n {4}order: 3;/);
});
