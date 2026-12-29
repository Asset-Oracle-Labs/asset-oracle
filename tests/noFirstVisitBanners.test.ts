import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

// Owner, 29 Dec 2026: no pop-up banners for a new user after sign-in, just the plain platform. The Mises
// (extension browser) tip and the "Make your first prediction" card are gone; keep them out.
test("the first-visit banners stay removed", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  assert.ok(!app.includes("ExtensionBrowserTip"));
  assert.ok(!app.includes("FirstPredictionGuide"));
  assert.ok(!existsSync("src/components/ExtensionBrowserTip.tsx"));
  assert.ok(!existsSync("src/components/FirstPredictionGuide.tsx"));
});
