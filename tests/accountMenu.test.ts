import { strict as assert } from "node:assert";
import { test } from "node:test";
import { menuPages } from "../src/content/accountMenu.ts";
import type { NavItem } from "../src/components/Nav.tsx";

const icon = (() => null) as unknown as NavItem["icon"];
const items = (...labels: NavItem["label"][]): NavItem[] => labels.map((label) => ({ label, icon }));

test("the wallet menu holds the old menu's pages, without Markets, and Settings once further down", () => {
  assert.deepEqual(
    menuPages(items("Home", "Discover", "My Proposals", "Portfolio", "Leaderboard", "Referrals", "Admin", "Guide", "Settings")),
    ["Home", "Discover", "My Proposals", "Portfolio", "Leaderboard", "Referrals", "Admin", "Guide"],
  );
  assert.deepEqual(menuPages(items("Home", "Markets", "Portfolio")), ["Home", "Portfolio", "Leaderboard"]);
});

test("team wallets keep Portfolio and Leaderboard, which the wallet menu always had", () => {
  assert.deepEqual(menuPages(items("Support Admin", "Discover")), ["Support Admin", "Discover", "Portfolio", "Leaderboard"]);
});
