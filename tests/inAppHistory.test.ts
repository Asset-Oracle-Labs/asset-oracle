import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { depthOf, pushedState, replacedState } from "../src/utils/inAppHistory.ts";

test("Back steps back through in-app pages; only a page opened from a link falls back (owner, 22 Dec 2026)", () => {
  assert.equal(depthOf(null), 0);
  assert.equal(depthOf({}), 0);
  assert.equal(depthOf({ scrollY: 300 }), 0);
  assert.equal(depthOf({ aoDepth: "2" }), 0);
  const first = pushedState(null);
  assert.deepEqual(first, { aoDepth: 1 });
  const second = pushedState({ ...first, scrollY: 420 });
  assert.deepEqual(second, { aoDepth: 2 });
  // Replacing in place (a tab, a tidied address) keeps the depth, so Back still knows a page of ours is behind.
  assert.deepEqual(replacedState({ ...second, scrollY: 10 }), { aoDepth: 2 });
  assert.deepEqual(replacedState(null), {});
});

test("every page Back button goes to where it was opened from, not a fixed page", () => {
  const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(app, /onBack=\{\(\) => navigateTo\(/);
  assert.match(app, /function goBackToMarkets\(\) \{[\s\S]*?goBackInApp\(/);
  // History entries the app writes keep the depth.
  assert.doesNotMatch(app, /history\.(pushState|replaceState)\((null|\{\}),/);
  for (const page of ["AgentsPage", "TermsOfServicePage", "PrivacyPage", "DevelopersPage", "ContactPage"]) {
    const source = readFileSync(new URL(`../src/pages/${page}.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /Back to home/, page);
  }
});
