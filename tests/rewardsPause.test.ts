import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pausedChainIds, rewardsPausedText } from "../src/utils/rewards.ts";
import { REWARDS_PAUSE_TERMS } from "../src/config/rewardsTerms.ts";

test("only a plain true from the pot counts as paused", () => {
  assert.deepEqual(pausedChainIds([
    { chainId: 42420, frozen: true },
    { chainId: 56, frozen: false },
    { chainId: 8453, frozen: undefined },
    { chainId: 42421, frozen: "true" },
  ]), [42420]);
  assert.deepEqual(pausedChainIds([]), []);
});

test("the paused notice names each chain once, and says nothing when nothing is paused", () => {
  assert.equal(rewardsPausedText([]), null);
  assert.equal(rewardsPausedText(["Asset Chain"]),
    "Rewards are paused for this wallet on Asset Chain while we look into it. Your earnings stay yours, and you can claim them as usual once the pause is lifted.");
  assert.match(rewardsPausedText(["Asset Chain", "BNB Chain", "Asset Chain", "Base"])!, /on Asset Chain, BNB Chain and Base while/);
});

test("the four pause sentences match the pot's 180-day window and appear in the Terms and the programme rules", () => {
  assert.equal(REWARDS_PAUSE_TERMS.length, 4);
  assert.match(REWARDS_PAUSE_TERMS[2], /180 days/);
  assert.match(REWARDS_PAUSE_TERMS[3], /Claims page/);
  const terms = readFileSync(new URL("../src/pages/TermsOfServicePage.tsx", import.meta.url), "utf8");
  assert.match(terms, /REWARDS_PAUSE_TERMS\.join\(" "\)/);
  const ambassador = readFileSync(new URL("../src/pages/AmbassadorPage.tsx", import.meta.url), "utf8");
  assert.match(ambassador, /REWARDS_PAUSE_TERMS\.map/);
  assert.match(ambassador, /<RewardsPausedNotice address=\{address\} \/>/);
  const claims = readFileSync(new URL("../src/pages/AccountPage.tsx", import.meta.url), "utf8");
  assert.match(claims, /<RewardsPausedNotice address=\{address\} \/>/);
});

test("the paused notice reads the pot's public frozen state and gives the support address", () => {
  const notice = readFileSync(new URL("../src/components/RewardsPausedNotice.tsx", import.meta.url), "utf8");
  assert.match(notice, /functionName: "frozen"/);
  assert.match(notice, /SITE\.contactEmail/);
});
