import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSettings, resolveTheme } from "../src/settings/settingsStore.ts";
// @ts-expect-error plain JavaScript build script
import { lightColour, renderLightTheme } from "../scripts/build-light-theme.mjs";

test("theme setting: the device's own by default (Light when it has none), Light or Dark when picked", () => {
  assert.equal(parseSettings(null).theme, "system");
  assert.equal(parseSettings(JSON.stringify({ theme: "neon" })).theme, "system");
  // A "light" or "dark" saved as the default of its day (Light 6 to 11 Dec, Dark 11 to 26 Dec 2026) was never picked,
  // so it follows the device now.
  assert.equal(parseSettings(JSON.stringify({ theme: "light", currency: "NGN" })).theme, "system");
  assert.equal(parseSettings(JSON.stringify({ theme: "dark" })).theme, "system");
  assert.equal(parseSettings(JSON.stringify({ theme: "light", themePicked: true })).theme, "light");
  assert.equal(parseSettings(JSON.stringify({ theme: "dark", themePicked: true })).theme, "dark");
  assert.equal(parseSettings(JSON.stringify({ theme: "system" })).theme, "system");
  // Changing another setting keeps a picked theme.
  const picked = parseSettings(JSON.stringify({ theme: "dark", themePicked: true }));
  assert.equal(parseSettings(JSON.stringify({ ...picked, currency: "GHS" })).theme, "dark");
  // "system": Dark only on a device set to dark; set to light, or no setting at all, gets Light.
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("light", true), "light");
});

test("light partners: page off-white, light text navy, bright accents darkened for reading on white", () => {
  assert.equal(lightColour(7, 26, 36, 1, "bg"), "#F7F5F0");
  assert.equal(lightColour(242, 252, 255, 1, "text"), "#0B1F2A");
  assert.equal(lightColour(18, 217, 245, 1, "text"), "#0A7F99");
  assert.equal(lightColour(4, 24, 29, 1, "text"), "#04181D");
});

test("light theme is up to date (run node scripts/build-light-theme.mjs after changing styles)", () => {
  assert.equal(readFileSync("src/theme-light.css", "utf8"), renderLightTheme());
});

test("the opening screen uses the same theme rule as the app (the device's own unless Light or Dark was picked)", () => {
  const splash = readFileSync("public/splash.js", "utf8");
  assert.match(splash, /saved\.themePicked === true && \(saved\.theme === "light" \|\| saved\.theme === "dark"\)/);
  assert.match(splash, /: "system";/);
  assert.match(splash, /prefers-color-scheme: dark/);
});
