import { strict as assert } from "node:assert";
import { test } from "node:test";
import { isAndroidExtensionBrowser } from "../src/utils/extensionBrowser.ts";
import { faqItems, searchFaq, HOME_FAQ } from "../src/content/faq.ts";

test("extension browsers on Android are detected; wallet in-app WebViews and desktop are not", () => {
  const mises = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
  const webview = "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36";
  const desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
  assert.equal(isAndroidExtensionBrowser(mises, true), true);
  assert.equal(isAndroidExtensionBrowser(mises, false), false);
  assert.equal(isAndroidExtensionBrowser(webview, true), false);
  assert.equal(isAndroidExtensionBrowser(desktop, true), false);
});

test("FAQ: every question has a section, home shows four, search finds by words", () => {
  const items = faqItems({ isTestnet: true, feeTokenSymbol: "USDT" });
  assert.ok(items.every((item) => item.section));
  assert.equal(items.filter((item) => (HOME_FAQ as readonly string[]).includes(item.question)).length, 4);
  assert.ok(searchFaq(items, "refund").length >= 1);
  assert.ok(searchFaq(items, "WRONG network").some((item) => item.question.startsWith("My wallet is on the wrong network")));
  assert.equal(searchFaq(items, "").length, items.length);
});
