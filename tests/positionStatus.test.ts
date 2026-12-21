import { strict as assert } from "node:assert";
import { test } from "node:test";
import { describePosition, refundReason } from "../src/utils/positionStatus.ts";

const base = { yesStake: "10", noStake: "0", claimed: false, claimableAmount: "0" };

test("a refunded market never shows Pending, claimed or not", () => {
  // Closed without both sides (or timed out): REFUNDABLE keeps outcome 0 on-chain.
  const open = describePosition({ ...base, status: 4, outcome: 0, claimableAmount: "10" });
  assert.equal(open.headline, "Refunded");
  assert.equal(open.outcomeLabel, "No result: stakes refunded");
  assert.equal(open.claimLabel, "Refund ready, open Claims");
  assert.equal(open.payoutValue, "10");
  assert.equal(open.profit, 0);
  assert.equal(open.canClaim, true);

  // The bot paid the refund: claimed is true and nothing is left to claim.
  const paid = describePosition({ ...base, status: 4, outcome: 0, claimed: true, claimableAmount: "0" });
  assert.equal(paid.headline, "Refunded · Claimed");
  assert.equal(paid.claimLabel, "Claimed");
  assert.equal(paid.payoutLabel, "Refund paid");
  assert.equal(paid.payoutValue, "10");
  assert.equal(paid.profit, 0);
  assert.equal(paid.canClaim, false);
  for (const view of [open, paid]) {
    assert.doesNotMatch(`${view.headline} ${view.outcomeLabel} ${view.claimLabel} ${view.payoutValue}`, /pending/i);
  }
});

test("cancelled and invalid-result markets are refunds too", () => {
  const cancelled = describePosition({ ...base, status: 5, outcome: 0, claimed: true });
  assert.equal(cancelled.headline, "Refunded · Claimed");
  assert.equal(cancelled.outcomeLabel, "Market cancelled: stakes refunded");

  const invalid = describePosition({ ...base, status: 3, outcome: 3, claimableAmount: "10" });
  assert.equal(invalid.headline, "Refunded");
  assert.equal(invalid.phase, "refund");
  assert.equal(invalid.outcomeLabel, "Invalid result: stakes refunded");

  assert.equal(refundReason(3, 1), null);
  assert.equal(refundReason(0, 0), null);
});

test("a settled win shows Settled, then Settled · Claimed with the amount paid", () => {
  const win = describePosition({ ...base, status: 3, outcome: 1, claimableAmount: "17.5", payoutAmount: "17.5" });
  assert.equal(win.headline, "Settled");
  assert.equal(win.outcomeLabel, "YES");
  assert.equal(win.payoutLabel, "Winnings to claim");
  assert.equal(win.claimLabel, "Ready to claim, open Claims");
  assert.equal(win.profit, 7.5);
  assert.equal(win.won, true);

  const paid = describePosition({ ...base, status: 3, outcome: 1, claimed: true, claimableAmount: "0", payoutAmount: "17.5" });
  assert.equal(paid.headline, "Settled · Claimed");
  assert.equal(paid.payoutLabel, "Winnings paid");
  assert.equal(paid.payoutValue, "17.5");
  assert.equal(paid.profit, 7.5);
  assert.equal(paid.claimLabel, "Claimed");
});

test("older account data without the paid amount never shows a claimed win as a loss", () => {
  const paid = describePosition({ ...base, status: 3, outcome: 1, claimed: true, claimableAmount: "0" });
  assert.equal(paid.headline, "Settled · Claimed");
  assert.equal(paid.payoutValue, "Paid");
  assert.equal(paid.profit, null);
});

test("a settled loss shows Settled and nothing to claim, even when the contract marks it claimed", () => {
  for (const claimed of [false, true]) {
    const lost = describePosition({ ...base, status: 3, outcome: 2, claimed });
    assert.equal(lost.headline, "Settled");
    assert.equal(lost.outcomeLabel, "NO");
    assert.equal(lost.claimLabel, "Nothing to claim, this prediction lost");
    assert.equal(lost.profit, -10);
    assert.equal(lost.canClaim, false);
  }
});

test("markets without a result yet say so", () => {
  assert.equal(describePosition({ ...base, status: 0, outcome: 0 }).headline, "Awaiting result");
  assert.equal(describePosition({ ...base, status: 1, outcome: 0 }).headline, "Awaiting result");
  assert.equal(describePosition({ ...base, status: 2, outcome: 1 }).headline, "Result under review");
  assert.equal(describePosition({ ...base, status: 6, outcome: 0 }).headline, "In arbitration");
  const waiting = describePosition({ ...base, status: 1, outcome: 0 });
  assert.equal(waiting.outcomeLabel, "Not decided yet");
  assert.equal(waiting.claimLabel, "Not settled yet");
  assert.equal(waiting.profit, null);
  assert.equal(describePosition({ ...base, status: 9, outcome: 0 }).headline, "Status unavailable");
});
