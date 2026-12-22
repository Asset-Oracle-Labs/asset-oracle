import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGE_META, robotsTxt, sitemapXml, structuredDataJson, FOUNDER } from "../src/config/seo.ts";
import { faqItems } from "../src/content/faq.ts";
import { fillIndexHtml } from "../src/config/siteMeta.ts";

const MAINNET = "https://assetoracleapp.xyz";
const faq = faqItems({ isTestnet: false, feeTokenSymbol: "USDT" });

test("mainnet robots.txt points to the sitemap and keeps personal pages out", () => {
  const robots = robotsTxt(MAINNET, true);
  assert.ok(robots.includes("Sitemap: https://assetoracleapp.xyz/sitemap.xml"));
  assert.ok(robots.includes("Disallow: /portfolio"));
  assert.ok(!robots.includes("Disallow: /markets"));
});

test("mainnet robots.txt never blocks the whole site", () => {
  const lines = robotsTxt(MAINNET, true).split("\n");
  assert.ok(!lines.includes("Disallow: /"), "the Not Found page's path must not become Disallow: /");
  assert.equal(lines.filter((line) => line.startsWith("Disallow:")).length, new Set(lines.filter((line) => line.startsWith("Disallow:"))).size);
});

test("testnet robots.txt has no sitemap", () => {
  assert.ok(!robotsTxt("https://testnet.assetoracleapp.xyz", false).includes("Sitemap"));
});

test("the sitemap lists only public pages", () => {
  const xml = sitemapXml(MAINNET, "2026-11-20");
  assert.ok(xml.includes("<loc>https://assetoracleapp.xyz/</loc>"));
  assert.ok(xml.includes("<loc>https://assetoracleapp.xyz/discover</loc>"));
  // The Markets list page was removed (22 Dec 2026); its address is no longer listed.
  assert.ok(!xml.includes("<loc>https://assetoracleapp.xyz/markets</loc>"));
  assert.ok(xml.includes("<loc>https://assetoracleapp.xyz/developers</loc>"));
  assert.ok(!xml.includes("/portfolio") && !xml.includes("/admin"));
});

test("structured data names Asset Oracle, its founder and the FAQ", () => {
  const data = JSON.parse(structuredDataJson(MAINNET, faq));
  const types = data["@graph"].map((node: { "@type": string }) => node["@type"]);
  assert.deepEqual(types, ["Organization", "Person", "WebSite", "FAQPage"]);
  const person = data["@graph"][1];
  assert.equal(person.name, FOUNDER.name);
  assert.equal(person.alternateName, "Damilare Ogunmodede");
  assert.equal(person.jobTitle, "Founder & CEO");
  assert.ok(person.sameAs.includes("https://x.com/dreazyempire"));
  assert.equal(data["@graph"][3].mainEntity.length, faq.length);
});

test("index.html gets its robots tag and structured data per network", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const mainnet = fillIndexHtml(html, { siteUrl: MAINNET, listed: true, structuredData: structuredDataJson(MAINNET, faq) });
  assert.ok(mainnet.includes('<meta name="robots" content="index, follow'));
  assert.ok(mainnet.includes('"@type":"Person"'));
  assert.ok(!mainnet.includes("%ROBOTS%") && !mainnet.includes("%STRUCTURED_DATA%"));
  const testnet = fillIndexHtml(html, { siteUrl: "https://testnet.assetoracleapp.xyz", listed: false, structuredData: "{}" });
  assert.ok(testnet.includes('<meta name="robots" content="noindex, nofollow"'));
});

test("every public page has a title", () => {
  for (const meta of Object.values(PAGE_META)) assert.ok(meta.title.includes("Asset Oracle") && meta.title.length <= 75, meta.title);
});

test("structured data names the project Asset Oracle, with its other names and its own profiles", () => {
  const graph = JSON.parse(structuredDataJson(MAINNET, faq))["@graph"];
  const organization = graph.find((node: { "@type": string }) => node["@type"] === "Organization");
  const website = graph.find((node: { "@type": string }) => node["@type"] === "WebSite");
  assert.equal(organization.name, "Asset Oracle");
  assert.equal(website.name, "Asset Oracle");
  assert.ok(organization.alternateName.includes("Asset Oracle App"));
  assert.ok(website.alternateName.includes("Asset Oracle App"));
  assert.equal(organization.logo.url, "https://assetoracleapp.xyz/icon-512.png");
  for (const profile of ["https://x.com/assetoracle", "https://t.me/assetoracle", "https://github.com/Asset-Oracle-Labs"]) {
    assert.ok(organization.sameAs.includes(profile), profile);
  }
});
