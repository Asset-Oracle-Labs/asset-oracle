import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { badgeShowcase, moveLabel, pnlPath, pnlSeries, pnlShareText, signedDollars, tradingSummary } from "../src/utils/portfolioStats.ts";
import { BOARD_CATEGORY_TABS, BOARD_PERIOD_TABS } from "../src/content/leaderboard.ts";
import { activeBarItem } from "../src/content/bottomBar.ts";

const read = (path: string) => readFileSync(path, "utf8");
const DAY = 86_400_000;
const now = Date.parse("2026-12-22T12:00:00Z");
const at = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
// Status 3 SETTLED, outcome 1 YES / 2 NO; status 0 OPEN.
const position = (marketId: number, yes: string, no: string, status: number, outcome: number, payout: string, daysAgo: number) => ({
  managerAddress: "0xM", marketId, question: `Q${marketId}`, yesStake: yes, noStake: no, status, outcome, claimed: true,
  timestamp: at(daysAgo + 1), tokenDecimals: 6, claimableAmount: "0", payoutAmount: payout,
});
const finalized = (marketId: number, daysAgo: number) => ({
  type: "MarketFinalized" as const, managerAddress: "0xM", transactionHash: "0x", blockNumber: "1", timestamp: at(daysAgo), marketId: String(marketId), amount: null, outcome: 1,
});

test("PNL adds up settled results inside the range, oldest first, from 0", () => {
  const positions = [
    position(1, "10", "0", 3, 1, "18", 0.5), // won 8, half a day ago
    position(2, "0", "5", 3, 1, "0", 3), // lost 5, three days ago
    position(3, "20", "0", 3, 2, "0", 20), // lost 20, twenty days ago
    position(4, "7", "0", 0, 0, "0", 0), // still open
  ];
  const history = [finalized(1, 0.5), finalized(2, 3), finalized(3, 20)];
  assert.equal(pnlSeries(positions, history, "1d", now).total, 8);
  const week = pnlSeries(positions, history, "7d", now);
  assert.equal(week.total, 3);
  assert.equal(week.results, 2);
  assert.deepEqual(week.points.map((point) => point.value), [0, -5, 3, 3]);
  assert.equal(pnlSeries(positions, history, "30d", now).total, -17);
  assert.equal(pnlSeries(positions, history, "all", now).total, -17);
  const summary = tradingSummary(positions);
  assert.deepEqual(summary, { volume: 42, open: 1, markets: 4 });
  const path = pnlPath(week.points, 340, 130);
  assert.match(path.line, /^M0\.0 /);
  assert.match(path.area, /Z$/);
});

test("money, moves and the share text read plainly", () => {
  assert.equal(signedDollars(212.4), "+$212.40");
  assert.equal(signedDollars(-10), "−$10.00");
  assert.equal(signedDollars(0), "$0.00");
  assert.deepEqual(moveLabel(3), { text: "↑ 3", tone: "up" });
  assert.deepEqual(moveLabel(-1), { text: "↓ 1", tone: "down" });
  assert.deepEqual(moveLabel(0), { text: "—", tone: "same" });
  assert.deepEqual(moveLabel(null), { text: "New", tone: "new" });
  assert.equal(pnlShareText(212.4, "7d", 64), "My Asset Oracle PNL for the last 7 days: +$212.40, right 64% of the time.");
  assert.equal(pnlShareText(-5, "all", null), "My Asset Oracle PNL for all time: −$5.00.");
});

test("the badge showcase puts earned badges first; tiers come from all-time points; Ambassador only when earned", () => {
  const badges = badgeShowcase(["early-tester", "first"], 1_200);
  assert.deepEqual(badges.filter((badge) => badge.earned).map((badge) => badge.label), ["Early Tester", "Bronze", "Silver", "First call"]);
  assert.ok(badges.some((badge) => badge.label === "Diamond" && !badge.earned));
  assert.ok(!badges.some((badge) => badge.id === "ambassador"));
  assert.ok(badgeShowcase(["ambassador"], 0).some((badge) => badge.id === "ambassador" && badge.earned));
});

test("Portfolio keeps the USDT and gas balances with one Add / Withdraw funds button that opens Fund; Owllet Pay on computers only", () => {
  const portfolio = read("src/components/Portfolio.tsx");
  assert.match(portfolio, /Add \/ Withdraw funds/);
  assert.match(portfolio, /onClick=\{onFund\}/);
  assert.match(portfolio, /chain\.nativeSymbol/);
  assert.match(portfolio, /FEE_TOKEN_SYMBOL/);
  assert.match(portfolio, /<div className="pf-owllet-desktop"><OwlletFundsBanner \/><\/div>/);
  assert.match(read("src/components/portfolio/portfolioPage.css"), /\.pf-owllet-desktop \{ display: none; \}\s*@media \(min-width: 901px\) \{ \.pf-owllet-desktop \{ display: block; \} \}/);
  // Fund holds the testnet faucet now, so the Portfolio no longer shows it.
  assert.doesNotMatch(portfolio, /TestUsdcClaim/);
  assert.match(read("src/App.tsx"), /onFund=\{\(\) => setFundOpen\(true\)\}\s*onNavigate=\{navigateTo\}/);
  for (const part of ["Hello, ", "Badge showcase", "Profit and loss", "Trading volume", "Open positions", "Markets played", "Win rate", "Current streak", "Share my PNL on X", "Your positions"]) {
    assert.ok(portfolio.includes(part), part);
  }
});

test("the Leaderboard has its own page, periods, categories, your row once and drawn medals", () => {
  assert.deepEqual(BOARD_PERIOD_TABS.map((tab) => tab.label), ["This week", "This season", "All time"]);
  assert.deepEqual(BOARD_CATEGORY_TABS.map((tab) => tab.label), ["All", "Referral", "On-chain"]);
  assert.deepEqual(BOARD_CATEGORY_TABS.map((tab) => tab.key), ["all", "referral", "onchain"]);
  const page = read("src/pages/LeaderboardPage.tsx");
  assert.match(page, /\{pinned && row\(pinned, true\)\}/);
  assert.match(page, /\["gold", "silver", "bronze"\]/);
  assert.match(page, /<MedalIcon tier=\{medal\}/);
  assert.match(page, /<WalletAvatar wallet=\{item\.wallet\} name=\{name\} className="board-avatar"/);
  assert.match(read("src/components/Portfolio.tsx"), /<WalletAvatar wallet=\{wallet\} name=\{name\} className="pf-avatar"/);
  const app = read("src/App.tsx");
  assert.match(app, /Leaderboard: "\/leaderboard"/);
  assert.match(app, /leaderboard: "Leaderboard"/);
  assert.match(app, /<LeaderboardPage address=\{address\}/);
  assert.equal(activeBarItem("Leaderboard", false), "Portfolio");
  assert.match(read("src/markets/marketApi.ts"), /\/api\/referrals\/points-board\?/);
});

test("Zcash, Hyperliquid and XRP Quick Rounds cards carry their logo colours", () => {
  const css = read("src/components/QuickRoundsPanel.css");
  for (const key of ["zec", "hype", "xrp"]) assert.match(css, new RegExp(`\\.quick-rounds\\[data-asset="${key}"\\] \\{ --qr-brand: #[0-9A-F]{6}; --qr-brand-bg: linear-gradient`));
});

test("leaderboard shows you once: in place when listed, pinned only when outside the list", async () => {
  const { boardRowsWithYou } = await import("../src/utils/portfolioStats.ts");
  const rows = [{ wallet: "0xAAA", rank: 1 }, { wallet: "0xBbB", rank: 2 }];
  assert.deepEqual(boardRowsWithYou(rows, { wallet: "0xbbb", rank: 2 }), { pinned: null, inList: true });
  const outside = { wallet: "0xCCC", rank: 140 };
  assert.deepEqual(boardRowsWithYou(rows, outside), { pinned: outside, inList: false });
  assert.deepEqual(boardRowsWithYou(rows, null), { pinned: null, inList: false });
});

test("every showcase badge has Real metal pin artwork", () => {
  const art = read("src/components/art/BadgeArt.tsx");
  for (const id of ["early-tester", "ambassador", "tier-bronze", "tier-silver", "tier-gold", "tier-diamond", "first", "regular", "veteran", "hot", "underdog", "sharp", "ace", "graduate"]) {
    assert.match(art, new RegExp(`"?${id}"?: \\{ icon: \\w+, colours: \\[[^\\]]+\\], rim: "(brass|bronze|silver|gold)" \\}`));
  }
  assert.match(read("src/components/Portfolio.tsx"), /<BadgeArt id=\{badge\.id\} earned=\{badge\.earned\} \/>/);
});

test("Real metal wallet pictures come from the wallet address and never change", async () => {
  const { walletIconLook, WALLET_ICON_COLOURS } = await import("../src/utils/walletIcon.ts");
  const look = walletIconLook("0x6649bA44fA9C");
  assert.deepEqual(walletIconLook("0x6649ba44fa9c"), look);
  assert.equal(look.shapes.length, 3);
  for (const shape of look.shapes) {
    assert.ok((WALLET_ICON_COLOURS as readonly string[]).includes(shape.colour));
    assert.notEqual(shape.colour, look.background);
    assert.ok(Math.hypot(shape.x, shape.y) <= 64.1 && shape.turn >= 0 && shape.turn <= 360);
  }
  for (let i = 1; i < 3; i++) {
    assert.ok(Math.hypot(look.shapes[i].x, look.shapes[i].y) >= (i * 64) / 3 - 0.1, "later shapes sit further out");
  }
  const looks = new Set(["0x1", "0x2", "0x3", "0x4", "0x5", "0x6", "0x7", "0x8"].map((w) => JSON.stringify(walletIconLook(w))));
  assert.ok(looks.size >= 6, "different wallets get different pictures");
  assert.match(read("src/components/WalletAvatar.tsx"), /walletIconLook\(wallet\)/);
});
