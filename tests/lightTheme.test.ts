import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseSettings, resolveTheme } from "../src/settings/settingsStore.ts";
// @ts-expect-error plain JavaScript build script
import { lightColour, renderLightTheme } from "../scripts/build-light-theme.mjs";

test("theme setting: dark by default, light or the device's choice when picked", () => {
  assert.equal(parseSettings(null).theme, "dark");
  assert.equal(parseSettings(JSON.stringify({ theme: "dark" })).theme, "dark");
  assert.equal(parseSettings(JSON.stringify({ theme: "neon" })).theme, "dark");
  // A "light" saved while Light was the default (6 to 11 Dec 2026) was never picked, so it opens Dark now.
  assert.equal(parseSettings(JSON.stringify({ theme: "light", currency: "NGN" })).theme, "dark");
  assert.equal(parseSettings(JSON.stringify({ theme: "light", themePicked: true })).theme, "light");
  assert.equal(parseSettings(JSON.stringify({ theme: "system" })).theme, "system");
  // Changing another setting keeps a picked theme.
  const picked = parseSettings(JSON.stringify({ theme: "light", themePicked: true }));
  assert.equal(parseSettings(JSON.stringify({ ...picked, currency: "GHS" })).theme, "light");
  assert.equal(resolveTheme("system", true), "light");
  assert.equal(resolveTheme("system", false), "dark");
  assert.equal(resolveTheme("dark", true), "dark");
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

test("the opening screen uses the same theme rule as the app (dark unless Light was picked)", () => {
  const splash = readFileSync("public/splash.js", "utf8");
  assert.match(splash, /saved\.theme === "light" && saved\.themePicked === true/);
  assert.match(splash, /: "dark";/);
});
