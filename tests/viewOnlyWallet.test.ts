import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isViewOnlyWalletRole, VIEW_ONLY_NOTE, workspaceExtraPages } from "../src/utils/viewOnlyWallet";

test("only the Support admin wallet is view-only, and never when it is also the owner", () => {
  assert.equal(isViewOnlyWalletRole("REGIONAL_CREATOR", false), true);
  assert.equal(isViewOnlyWalletRole("REGIONAL_CREATOR", true), false);
  for (const role of ["OWNER", "MARKET_CREATOR", "VALIDATOR_1", "USER", null, undefined]) {
    assert.equal(isViewOnlyWalletRole(role, false), false, String(role));
  }
});

test("the Support admin wallet also opens Discover; other team wallets open nothing extra", () => {
  assert.deepEqual(workspaceExtraPages("REGIONAL_CREATOR"), ["Discover"]);
  assert.deepEqual(workspaceExtraPages("MARKET_CREATOR"), []);
  assert.deepEqual(workspaceExtraPages(undefined), []);
  assert.match(VIEW_ONLY_NOTE, /Support admin/);
});

test("every control that stakes, trades or bets checks the view-only wallet", () => {
  const files = [
    "src/components/OnchainMarketActions.tsx",
    "src/components/PositionTrade.tsx",
    "src/components/ParlayPanel.tsx",
    "src/components/MatchPicks.tsx",
    "src/components/QuickRoundsPanel.tsx",
    "src/components/engagement/PracticePanel.tsx",
  ];
  for (const file of files) {
    assert.match(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /useViewOnlyWallet\(\)/, file);
  }
  assert.match(readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8"), /<ViewOnlyWalletContext\.Provider value=\{viewOnlyWallet\}>/);
});
