import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Tester feedback (29 Dec 2026): the market page had eight section tabs and showed the market ID, its creation
// transaction and the contract's status near the top.
const page = () => readFileSync("src/components/MarketDetailPage.tsx", "utf8");

test("the market page has four sections: Overview, Chart, Activity and Comments", () => {
  const source = page();
  assert.match(source, /const MARKET_DETAIL_SECTIONS = \["status", "chart", "activity", "discussion"\] as const;/);
  const labels = [...source.matchAll(/tabButton\("(\w+)", "([^"]+)"\)/g)].map((m) => m[2]);
  assert.deepEqual(labels, ["Overview", "Chart", "Activity", "Comments"]);
  // Overview holds how it resolves and the exact rule; Activity holds the order book and holders.
  const overview = source.slice(source.indexOf('{activeMarketDetailSection === "status" && <>'), source.indexOf('{activeMarketDetailSection === "discussion"'));
  assert.match(overview, /<ResolutionPanel/);
  assert.match(overview, /<details className="market-rule-details">\n {6}<summary>Exact rule<\/summary>[\s\S]*?What decides YES or NO\?[\s\S]*?<\/details>/);
  const activity = source.slice(source.indexOf('{activeMarketDetailSection === "activity" && validOnchainMarketId && <>'));
  assert.match(activity, /tradable && <OrderBookPanel/);
  assert.match(activity, /<HoldersPanel/);
});

test("the market ID, creation transaction and contract status sit in one fold at the bottom", () => {
  const source = page();
  const hero = source.slice(source.indexOf('<header className="market-detail-hero">'), source.indexOf("</header>"));
  assert.doesNotMatch(hero, /market-id-panel|Market creation transaction/);
  const start = source.indexOf('<details className="market-onchain-details">');
  const fold = source.slice(start, source.indexOf("</details>", start));
  assert.match(fold, /market-id-panel/);
  assert.match(fold, /Market creation transaction/);
  assert.match(fold, /<OnchainMarketStatus \/>/);
  assert.equal(source.match(/<OnchainMarketStatus \/>/g)?.length, 1);
});
