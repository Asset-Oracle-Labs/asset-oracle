import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filledCount, wealthGroups } from "../src/components/support/wealthGroups.ts";

const line = (personKey: string, group?: string) => ({ personKey, name: personKey, group, lineBillions: null, setBy: null, setAt: null });

test("Wealth lines: the boxes come in the backend's groups, in its order (26 Dec 2026: 25 people)", () => {
  const groups = wealthGroups([line("elon-musk", "International"), line("aliko-dangote", "Africa"), line("larry-page", "International"), line("changpeng-zhao", "Crypto")]);
  assert.deepEqual(groups.map((item) => item.group), ["International", "Africa", "Crypto"]);
  assert.deepEqual(groups[0].lines.map((item) => item.personKey), ["elon-musk", "larry-page"]);
  // An older backend sends no group: one list, as before.
  assert.deepEqual(wealthGroups([line("elon-musk"), line("jeff-bezos")]).map((item) => item.group), ["People"]);
});

test("Wealth lines: the count of people with a line ignores blank boxes", () => {
  const lines = [line("a"), line("b"), line("c")];
  assert.equal(filledCount(lines, { a: "28.6", b: "  ", c: "" }), 1);
  assert.equal(filledCount(lines, {}), 0);
});

test("Wealth lines: each person's box links their Forbes profile when the backend sends one", () => {
  const desk = readFileSync("src/components/support/SupportDesk.tsx", "utf8");
  assert.match(desk, /line\.forbesUrl && <> · <a href=\{line\.forbesUrl\} target="_blank" rel="noopener noreferrer"/);
  assert.match(desk, /<fieldset key=\{group\} className="support-wealth-group">/);
});
