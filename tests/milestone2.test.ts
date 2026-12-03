import { test } from "node:test";
import assert from "node:assert/strict";
import { featureOnFor } from "../src/config/features";
import { DEFAULT_SETTINGS, parseSettings, oddsLabel, displayTimeZone } from "../src/settings/settingsStore";
import { defaultCurrencyFor, localAmountText, POPULAR_CURRENCIES } from "../src/settings/currencies";
import { EN, MESSAGES } from "../src/i18n/messages";
import { translate } from "../src/i18n/t";

test("switches: on for mainnet, off for testnet unless listed", () => {
  assert.equal(featureOnFor("settings", false, "", ""), true);
  assert.equal(featureOnFor("settings", true, "", ""), false);
  assert.equal(featureOnFor("settings", true, "settings,walkthrough", ""), true);
  assert.equal(featureOnFor("freeGas", false, "", "freeGas"), false);
});

test("settings: bad saved values fall back to defaults", () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(parseSettings("not json"), DEFAULT_SETTINGS);
  const parsed = parseSettings(JSON.stringify({ language: "xx", oddsFormat: "weird", quickStakes: [1, -2, "x", 5, 7, 9, 11], hideBalances: true }));
  assert.equal(parsed.language, "en");
  assert.equal(parsed.oddsFormat, "percent");
  assert.equal(parsed.hideBalances, true);
  assert.ok(parsed.quickStakes.length <= 4 && parsed.quickStakes.every((value) => value > 0));
});

test("odds and time display", () => {
  assert.equal(oddsLabel(62, "percent"), "62%");
  assert.equal(oddsLabel(62, "multiplier"), "1.6×");
  assert.equal(oddsLabel(5, "multiplier"), "20×");
  assert.equal(oddsLabel(0, "multiplier"), "0%");
  assert.equal(displayTimeZone({ ...DEFAULT_SETTINGS, timeDisplay: "lagos" }), "Africa/Lagos");
  assert.equal(displayTimeZone({ ...DEFAULT_SETTINGS, timeDisplay: "device" }), undefined);
});

test("currencies: default from country, approximate local amounts", () => {
  assert.equal(defaultCurrencyFor("NG"), "NGN");
  assert.equal(defaultCurrencyFor("ke"), "KES");
  assert.equal(defaultCurrencyFor("ZZ"), "USDT");
  assert.equal(defaultCurrencyFor(null), "USDT");
  assert.equal(POPULAR_CURRENCIES.length, 9);
  const text = localAmountText(10, "NGN", { NGN: 1457 }, "en-NG");
  assert.ok(text?.startsWith("≈ ") && text.includes("14,570"));
  assert.equal(localAmountText(10, "USDT", { NGN: 1457 }), null);
  assert.equal(localAmountText(10, "NGN", null), null);
  assert.equal(localAmountText(10, "XYZ", { NGN: 1457 }), null);
});

test("translations: every language uses only known keys and keeps {values}", () => {
  for (const [language, messages] of Object.entries(MESSAGES)) {
    for (const [key, text] of Object.entries(messages)) {
      assert.ok(key in EN, `${language}: unknown key ${key}`);
      const wanted = (EN[key as keyof typeof EN].match(/\{\w+\}/g) ?? []).sort().join();
      assert.equal((text!.match(/\{\w+\}/g) ?? []).sort().join(), wanted, `${language}: ${key} placeholders`);
    }
  }
  assert.equal(translate("fr", "nav.Markets"), "Marchés");
  assert.equal(translate("sw", "stake.ifWins", { side: "YES" }), "YES ikishinda utapata takriban");
  assert.equal(translate("pcm", "nav.Admin"), "Admin");
});
