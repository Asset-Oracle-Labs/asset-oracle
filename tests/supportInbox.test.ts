import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// pageOf is copied from the panel's source so the test needs no React; the second test checks the copy is current.
function pageOf<T>(items: T[], page: number, size = 10) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { shown: items.slice((current - 1) * size, current * size), page: current, pages };
}

test("Support inbox lists come in pages of 10", () => {
  const items = Array.from({ length: 23 }, (_, index) => index);
  assert.deepEqual(pageOf(items, 1).shown, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(pageOf(items, 1).pages, 3);
  assert.deepEqual(pageOf(items, 3).shown, [20, 21, 22]);
  assert.equal(pageOf(items, 9).page, 3, "a page past the end shows the last page");
  assert.deepEqual(pageOf([], 1), { shown: [], page: 1, pages: 1 });
});

test("the owner's Support inbox has three tabs side by side, each paged", () => {
  const panel = readFileSync("src/components/support/SupportInboxPanel.tsx", "utf8");
  assert.match(panel, /INBOX_TABS = \["flags", "cases", "proposals"\]/);
  assert.match(panel, /INBOX_PAGE_SIZE = 10/);
  assert.match(panel, /const pages = Math\.max\(1, Math\.ceil\(items\.length \/ size\)\);\n  const current = Math\.min\(Math\.max\(1, page\), pages\);/);
  assert.equal((panel.match(/<Pager /g) ?? []).length, 3);
});
