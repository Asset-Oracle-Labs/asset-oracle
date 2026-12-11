import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fillSiteUrl, SITE_URL_PLACEHOLDER } from "../src/config/siteMeta.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("index.html has no hard-coded site address in its link and preview tags", () => {
  assert.ok(html.includes(SITE_URL_PLACEHOLDER));
  assert.ok(!html.includes("testnet.assetoracleapp.xyz"));
  assert.ok(!html.includes("images.weserv.nl"));
});

test("each network's build points its links and its link preview image at its own site", () => {
  const mainnet = fillSiteUrl(html, "https://assetoracleapp.xyz/");
  assert.ok(mainnet.includes('content="https://assetoracleapp.xyz/social-preview.jpg'));
  assert.ok(mainnet.includes('<link rel="canonical" href="https://assetoracleapp.xyz/"'));
  assert.ok(!mainnet.includes(SITE_URL_PLACEHOLDER));
  const testnet = fillSiteUrl(html, "https://testnet.assetoracleapp.xyz");
  // The main domain is not live before mainnet, so a testnet link must load the picture from the testnet site.
  assert.ok(testnet.includes('content="https://testnet.assetoracleapp.xyz/social-preview.jpg'), "testnet links load their preview from the testnet site");
});
