import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { searchMarkets } from "../src/utils/marketSearch.ts";

// The bottom bar (owner, 22 Dec 2026): Home, Discover, Search, Fund and Portfolio.
const read = (path: string) => readFileSync(path, "utf8");

test("the bottom bar has the owner's five buttons in order, each with an icon", async () => {
  const { BOTTOM_BAR_KEYS, activeBarItem } = await import("../src/content/bottomBar.ts");
  assert.deepEqual([...BOTTOM_BAR_KEYS], ["Home", "Discover", "Search", "Fund", "Portfolio"]);
  const bar = read("src/components/BottomBar.tsx");
  for (const icon of ["House", "Compass", "Search", "Wallet", "CircleUserRound"]) assert.match(bar, new RegExp(`icon: ${icon} \\}`));
  assert.equal(activeBarItem("Home", false), "Home");
  assert.equal(activeBarItem("Discover", false), "Discover");
  assert.equal(activeBarItem("History", false), "Portfolio");
  assert.equal(activeBarItem("Markets", true), "Fund");
  assert.equal(activeBarItem("Settings", false), null);
  // Every button shows its name, not just the one you are on (tester feedback, 29 Dec 2026).
  assert.match(bar, /\n {12}<span>\{key\}<\/span>\n/);
  assert.doesNotMatch(bar, /\{on && <span>/);
  // Shown everywhere but a validator's or creator's workspace.
  assert.match(read("src/App.tsx"), /\{!workspace && <BottomBar page=\{page\}/);
});

test("Search finds a market by its number first, then by words", () => {
  const m = (id: string, onchainMarketId: string, question: string, category = "Digital Assets", extra: Record<string, unknown> = {}) =>
    ({ id, onchainMarketId, question, category, resolutionRule: { sourceId: "coingecko", query: extra } });
  const markets = [
    m("a", "12", "Will Bitcoin close above $100,000?", "Digital Assets", { coinId: "bitcoin" }),
    m("b", "7", "Will gold close above $2,500?", "RWA"),
    m("c", "120", "Will the market have 12 trades?", "Economics"),
    { id: "d", onchainMarketId: "30", question: "Will the home side win?", category: "Sports", sport: "football", resolutionRule: { sourceId: "football-data", query: { homeTeam: "Arsenal", awayTeam: "Chelsea" } } },
  ];
  assert.deepEqual(searchMarkets(markets, "12").map((market) => market.id), ["a", "c"]);
  assert.deepEqual(searchMarkets(markets, "#7").map((market) => market.id), ["b"]);
  assert.deepEqual(searchMarkets(markets, "bitcoin").map((market) => market.id), ["a"]);
  assert.deepEqual(searchMarkets(markets, "crypto").map((market) => market.id), ["a"]);
  assert.deepEqual(searchMarkets(markets, "arsenal").map((market) => market.id), ["d"]);
  assert.deepEqual(searchMarkets(markets, "soccer").map((market) => market.id), ["d"]);
  assert.deepEqual(searchMarkets(markets, "  "), []);
});

test("Discover lists live markets by category, with a last row for any other live market", async () => {
  const { discoverSections } = await import("../src/content/discover.ts");
  const m = (id: string, category: string, sourceId: string, query: Record<string, unknown> = {}) => ({ id, question: id, category, resolutionRule: { sourceId, query } });
  const sections = discoverSections([m("btc", "Digital Assets", "coingecko"), m("wkc", "Digital Assets", "dexscreener"), m("gold", "RWA", "rwa"), m("quake", "Regional", "usgs"), m("river", "Regional", "local-gauge")]);
  // Earthquakes sit under Weather since 22 Dec 2026; anything with no Home category goes last. The older Bitcoin price
  // market has no Home tab, so it is on Discover's other side (Older markets), not in the Crypto row.
  assert.deepEqual(sections.map((section) => [section.label, section.markets.map((market) => market.id)]), [["Crypto", ["wkc"]], ["RWA", ["gold"]], ["Weather", ["quake"]], ["More markets", ["river"]]]);
  // App gives Discover the live markets only, so settled, refunded and disputed markets leave it.
  assert.match(read("src/App.tsx"), /<DiscoverPage markets=\{homeMarkets\}/);
});

test("Fund: mainnet copies the wallet address for USDT on the site's released chains and shows Owllet Pay; testnet shows Get gas beside Claim test USDC", () => {
  const sheet = read("src/components/FundSheet.tsx");
  assert.match(sheet, /Fund your wallet/);
  assert.match(sheet, /navigator\.clipboard\.writeText\(address\)/);
  // Only released chains (Asset Chain until BNB and Base are released in config/chainRelease.ts).
  assert.match(sheet, /RELEASED_CHAINS\.map/);
  assert.doesNotMatch(sheet, /SUPPORTED_CHAINS/);
  assert.match(sheet, /<OwlletPayCard \/>/);
  // Testnet branch comes before the mainnet tabs: no USDT and no Owllet Pay, but Get gas and Claim test USDC side by side
  // (owner, 29 Dec 2026), Get gas first, with the five faucet steps.
  const testnet = sheet.slice(sheet.indexOf(") : NETWORK.isTestnet ? ("), sheet.indexOf('aria-label="How to fund"'));
  assert.doesNotMatch(testnet, /OwlletPayCard|Send USDT/);
  assert.ok(testnet.indexOf("Get gas") < testnet.indexOf("Claim test USDC"));
  assert.match(sheet, /useState<FundTab>\(NETWORK\.isTestnet \? "gas" : "crypto"\)/);
  const steps = testnet.match(/<span className="fund-step-num" aria-hidden="true">\d<\/span>\s*<div className="fund-row-copy">\s*<strong>[^<]*/g) ?? [];
  assert.deepEqual(steps.map((step) => step.replace(/[\s\S]*<strong>/, "")), [
    "Copy your wallet address", "Paste your address", "Wait for at least {MIN_TEST_RWA} RWA", "Click Claim test USDC",
  ]);
  // Step 2 keeps the faucet link on the same line as its words (owner, 29 Dec 2026).
  assert.match(testnet, /<div className="fund-step-line">\s*<strong>Open the faucet<\/strong>\s*<a className="fund-copy fund-link"/);
  // Step 1: one thin line, the address shortened, Copy beside it; Copy still copies the whole address.
  assert.match(testnet, /<div className="fund-address is-inline">\s*<code title=\{address\}>\{shortAddress\(address\)\}<\/code>/);
  // Step 5 is the words alone.
  assert.match(testnet, /<strong>Click Claim test USDC<\/strong>\s*<\/div>\s*<\/li>/);
  assert.doesNotMatch(testnet, /fund-step-action/);
  assert.match(testnet, /href=\{TEST_USDC_FAUCET_RWA\}/);
  assert.match(sheet, /MIN_TEST_RWA = "0\.2"/);
  assert.match(testnet, /<TestUsdcClaim \/>/);
});

test("Add tUSDC to wallet asks the connected wallet, only on Asset Chain testnet", () => {
  const claim = read("src/components/TestUsdcClaim.tsx");
  assert.match(claim, /walletClient\.watchAsset\(/);
  assert.doesNotMatch(claim, /window as unknown as \{ ethereum/);
  assert.match(claim, /\{isConnected && !wrongChain && <button[^\n]*>Add tUSDC to wallet<\/button>\}/);
  // Get 100 test USDC and Add tUSDC to wallet side by side, even on a phone.
  assert.match(read("src/components/TestUsdcClaim.css"), /\.test-usdc-actions \{ display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;/);
});

test("the testnet tester guide is gone; Fund's Get gas and Claim test USDC tabs replace it", () => {
  const guide = read("src/pages/RoleGuidePage.tsx");
  assert.match(guide, /export type GuideKind = "owner" \| "validator";/);
  assert.doesNotMatch(guide, /TesterGuide|TestUsdcClaim|Testnet guide/);
  const app = read("src/App.tsx");
  assert.doesNotMatch(app, /"tester"/);
  assert.doesNotMatch(read("src/utils/funds.ts"), /testnet guide/);
});
