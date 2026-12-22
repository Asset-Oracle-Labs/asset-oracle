import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { legacyMarketsRedirect, withQuery } from "../src/utils/legacyMarketsRoutes.ts";
import { homeStartFromSearch } from "../src/content/homeCategories.ts";
import { discoverOtherSections } from "../src/content/discover.ts";

// Owner, 22 Dec 2026: one menu under the wallet button, the Markets page removed, and anything only it showed moved to
// Discover's other side.

test("the Markets page is gone, and nothing links to it as a page", () => {
  assert.equal(existsSync("src/pages/MarketsPage.tsx"), false);
  const app = readFileSync("src/App.tsx", "utf8");
  assert.doesNotMatch(app, /MarketsPage|navigateTo\("Markets"\)|label: "Markets"/);
  assert.doesNotMatch(readFileSync("src/components/Footer.tsx", "utf8"), /page: "Markets"|\/markets\/track-record/);
});

test("old Markets addresses go to where that part lives now; a market's own page stays", () => {
  assert.equal(legacyMarketsRedirect("/markets"), "/discover");
  assert.equal(legacyMarketsRedirect("/markets/"), "/discover");
  assert.equal(legacyMarketsRedirect("/markets/browse"), "/discover");
  assert.equal(legacyMarketsRedirect("/markets/quick-rounds"), "/?sub=quick-rounds");
  assert.equal(legacyMarketsRedirect("/markets/range-markets"), "/?sub=range");
  assert.equal(legacyMarketsRedirect("/markets/track-record"), "/track-record");
  assert.equal(legacyMarketsRedirect("/discover/track-record"), "/track-record");
  assert.equal(legacyMarketsRedirect("/markets/12"), null);
  assert.equal(legacyMarketsRedirect("/discover"), null);
  // The dispute link's ?disputes=1 survives the move; a target with its own query keeps it.
  assert.equal(withQuery("/track-record", "?disputes=1"), "/track-record?disputes=1");
  assert.equal(withQuery("/?sub=range", "?category=rwa"), "/?sub=range");
  assert.equal(withQuery("/discover", ""), "/discover");
});

test("Home opens Crypto > Quick Rounds or Range from an old link, otherwise Crypto's first tab (Quick Rounds)", () => {
  assert.deepEqual(homeStartFromSearch(""), { categoryKey: "crypto", subKey: "quick-rounds", fromLink: false });
  assert.deepEqual(homeStartFromSearch("?sub=quick-rounds"), { categoryKey: "crypto", subKey: "quick-rounds", fromLink: true });
  assert.deepEqual(homeStartFromSearch("?sub=range"), { categoryKey: "crypto", subKey: "range", fromLink: true });
  // Only the two Crypto views an old link can name; anything else opens as usual.
  assert.deepEqual(homeStartFromSearch("?sub=nft"), { categoryKey: "crypto", subKey: "quick-rounds", fromLink: false });
});

test("Discover's other side: headline markets, markets waiting for a result, cancelled markets", () => {
  const future = "2099-01-01T00:00:00Z";
  const past = "2020-01-01T00:00:00Z";
  const markets = [
    { id: "live", onchainLifecycleStatus: "OPEN", closesAt: future },
    { id: "pinned-old", onchainLifecycleStatus: "OPEN", closesAt: future, headlineAt: "2026-12-01T00:00:00Z" },
    { id: "pinned-new", onchainLifecycleStatus: "OPEN", closesAt: future, headlineAt: "2026-12-20T00:00:00Z" },
    { id: "motd", onchainLifecycleStatus: "OPEN", closesAt: future },
    { id: "closed-open", onchainLifecycleStatus: "OPEN", closesAt: past },
    { id: "closed", onchainLifecycleStatus: "CLOSED", closesAt: past },
    { id: "disputed", onchainLifecycleStatus: "DISPUTED", closesAt: past },
    { id: "refund", onchainLifecycleStatus: "REFUNDABLE", closesAt: past },
    { id: "settled", onchainLifecycleStatus: "SETTLED", closesAt: past },
    { id: "cancelled", onchainLifecycleStatus: "CANCELLED", closesAt: past },
    // A pinned market that has closed is no longer a headline.
    { id: "pinned-closed", onchainLifecycleStatus: "CLOSED", closesAt: past, headlineAt: "2026-12-21T00:00:00Z" },
  ];
  const live = new Set(["live", "pinned-old", "pinned-new", "motd"]);
  const settled = new Set(["settled"]);
  const sections = discoverOtherSections(markets, live, settled, "motd");
  assert.deepEqual(sections.map((section) => [section.key, section.markets.map((market) => market.id)]), [
    ["headlines", ["motd", "pinned-new", "pinned-old"]],
    ["waiting", ["closed-open", "closed", "pinned-closed"]],
    ["cancelled", ["cancelled"]],
  ]);
  // Empty rows are left out.
  assert.deepEqual(discoverOtherSections([markets[0]!], live, settled, null), []);
});

test("the track record has its own page, linked only from the footer, not from Discover or the menu", () => {
  assert.doesNotMatch(readFileSync("src/pages/DiscoverPage.tsx", "utf8"), /TrackRecord/);
  assert.match(readFileSync("src/components/Footer.tsx", "utf8"), /<a href=\{pathFor\("Track Record"\)\} onClick=\{\(event\) => go\(event, "Track Record"\)\}>Track record<\/a>/);
  const app = readFileSync("src/App.tsx", "utf8");
  assert.match(app, /"track-record": "Track Record"/);
  assert.match(app, /if \(page === "Track Record"\) \{[\s\S]*?<TrackRecordPanel /);
  assert.doesNotMatch(app, /label: "Track Record"/);
  // The dispute window's link opens the same page on disputed markets.
  assert.match(readFileSync("src/components/OnchainMarketActions.tsx", "utf8"), /href="\/track-record\?disputes=1"/);
});

test("signed out, the header shows only Connect wallet: the menu comes with a connected wallet", () => {
  const menu = readFileSync("src/components/AccountMenu.tsx", "utf8");
  assert.match(menu, /if \(!account\) \{\s*return <button type="button" className="account-connect" onClick=\{openConnectModal\}>Connect wallet<\/button>;\s*\}/);
  assert.doesNotMatch(menu, /account-menu-toggle/);
});
