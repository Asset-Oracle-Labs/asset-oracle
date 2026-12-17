import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fillSiteUrl, pageHtml, SITE_URL_PLACEHOLDER } from "../src/config/siteMeta.ts";
import { PAGE_META } from "../src/config/seo.ts";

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

test("each public page's own HTML names its own address, title and description", () => {
  const built = fillSiteUrl(html, "https://assetoracleapp.xyz");
  const faq = pageHtml(built, "https://assetoracleapp.xyz", PAGE_META.FAQ);
  assert.ok(faq.includes('<link rel="canonical" href="https://assetoracleapp.xyz/faq"'));
  assert.ok(faq.includes('<meta property="og:url" content="https://assetoracleapp.xyz/faq"'));
  assert.ok(faq.includes(`<title>${PAGE_META.FAQ.title}</title>`));
  assert.ok(/<meta\s+name="description"\s+content="Answers about predicting/.test(faq));
  assert.ok(/<meta\s+name="twitter:title"\s+content="FAQ \| Asset Oracle"/.test(faq));
  assert.ok(!faq.includes('href="https://assetoracleapp.xyz/" />'), "no home-page canonical left");
});
