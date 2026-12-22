import { strict as assert } from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Home on mainnet: the chain and Connect your AI row comes before the category row", () => {
  const home = read("src/pages/HomePage.tsx");
  const aiRow = home.indexOf("<ConnectAiLine");
  const categories = home.indexOf("<HomeCategoryStrip");
  assert.ok(aiRow > 0 && categories > 0 && aiRow < categories);
  // Testnet gets no row: App passes onOpenAgents only on mainnet.
  assert.match(read("src/App.tsx"), /onOpenAgents=\{NETWORK\.isTestnet \? undefined :/);
});

test("the Connect your AI row shows the wallet's current chain on mainnet", () => {
  const line = read("src/components/NetworkStatusLine.tsx");
  const body = line.slice(line.indexOf("export function ConnectAiLine"));
  assert.match(body, /MULTI_CHAIN/);
  assert.match(body, /<CurrentChainLabel \/>/);
});

test("the site is not offered as an installable app", () => {
  const html = read("index.html");
  assert.doesNotMatch(html, /rel="manifest"/);
  assert.doesNotMatch(html, /mobile-web-app-capable/);
  assert.equal(existsSync(new URL("../public/manifest.json", import.meta.url)), false);
  assert.doesNotMatch(read("src/App.tsx"), /InstallPopup/);
  assert.doesNotMatch(read("public/splash.js"), /beforeinstallprompt/);
  const main = read("src/main.tsx");
  assert.doesNotMatch(main, /serviceWorker\.register\(/);
  assert.match(main, /unregister\(\)/);
  const sw = read("public/sw.js");
  assert.match(sw, /registration\.unregister\(\)/);
  assert.doesNotMatch(sw, /addEventListener\("fetch"/);
});

test("Quick Rounds shows the real Zcash, Hyperliquid and XRP logos", () => {
  const panel = read("src/components/QuickRoundsPanel.tsx");
  for (const id of ["images/486/", "images/50882/", "images/44/"]) assert.ok(panel.includes(`https://assets.coingecko.com/coins/${id}`), id);
  assert.doesNotMatch(panel, /letter: "Z"|letter: "H"|letter: "X"/);
});
