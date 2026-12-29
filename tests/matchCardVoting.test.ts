import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cardReadiness, confirmationsNote, voteConfirmations } from "../src/utils/matchCardVoting.ts";
import { votingReadiness } from "../src/utils/votingReadiness.ts";

const HOUR = 3_600_000;
const t = (iso: string) => Date.parse(iso);

// Owner, 29 Dec 2026: one card per match on Verify, one vote for the whole card.
test("a match card opens for voting only once the game's result is read, or validators must check by hand", () => {
  const card = { lockTime: "2026-12-29T15:00:00Z", resultCheck: "waiting" as const, resolveAfter: "2026-12-29T18:00:00Z", byHandFrom: "2026-12-30T05:30:00Z" };
  assert.deepEqual(cardReadiness(card, t("2026-12-29T16:00:00Z")), { state: "waiting", opensAt: t("2026-12-29T18:00:00Z"), byHandFrom: t("2026-12-30T05:30:00Z") });
  assert.deepEqual(cardReadiness({ ...card, resultCheck: "read" }, t("2026-12-29T16:00:00Z")), { state: "read" });
  assert.deepEqual(cardReadiness({ ...card, resultCheck: "by-hand" }, t("2026-12-29T16:00:00Z")), { state: "by-hand" });
  assert.deepEqual(cardReadiness(card, t("2026-12-30T06:00:00Z")), { state: "by-hand" });
  // A server from before 29 Dec: only resultRead; by hand 15 hours after kickoff.
  assert.deepEqual(cardReadiness({ lockTime: card.lockTime, resultRead: true }), { state: "read" });
  assert.equal(cardReadiness({ lockTime: card.lockTime, resultRead: false }, t(card.lockTime) + 2 * HOUR).state, "waiting");
  assert.equal(cardReadiness({ lockTime: card.lockTime, resultRead: false }, t(card.lockTime) + 16 * HOUR).state, "by-hand");
});

test("one vote covers a match: one wallet confirmation per 25 options", () => {
  const items = Array.from({ length: 30 }, (_, i) => i);
  assert.deepEqual(voteConfirmations(items.slice(0, 8), 25).map((round) => round.length), [8]);
  assert.deepEqual(voteConfirmations(items, 25).map((round) => round.length), [25, 5]);
  assert.equal(confirmationsNote(8, 25), "One wallet confirmation covers all 8 options.");
  assert.equal(confirmationsNote(30, 25), "This match has 30 options, so your wallet asks 2 times (25 at a time).");
});

test("the validators' page shows one card per match with its options scrolling inside, and one vote button", () => {
  const panel = readFileSync("src/components/MatchCardVotesPanel.tsx", "utf8");
  assert.match(panel, /functionName: "voteMany"/);
  assert.doesNotMatch(panel, /functionName: "vote",/);
  assert.match(panel, /Vote on this match/);
  assert.match(panel, /className="match-card-vote-options"/);
  // Owner, 29 Dec 2026: a verified result can't be changed; a choice appears only for an option with no result.
  assert.match(panel, /outcome: item\.q\.suggested \? OUTCOME\[item\.q\.suggested\] :/);
  assert.match(panel, /ready\.state !== "waiting" && !q\.suggested && \(/);
  const css = readFileSync("src/style.css", "utf8");
  assert.match(css, /\.match-card-vote-options \{[^}]*max-height: 360px; overflow-y: auto;/);
});

// Owner, 29 Dec 2026: Admin says when a market is not open for voting yet, the same way validators see it.
test("a market is open for voting when validators can vote, as on their page", () => {
  const close = t("2026-12-29T12:00:00Z");
  assert.deepEqual(votingReadiness({ closeTimeMs: close, hasEvidence: true, resultDueMs: null }, close + HOUR), { state: "open", withEvidence: true });
  assert.deepEqual(votingReadiness({ closeTimeMs: close, hasEvidence: false, resultDueMs: close + 24 * HOUR }, close + HOUR), { state: "result-not-out", opensAt: close + 24 * HOUR });
  assert.deepEqual(votingReadiness({ closeTimeMs: close, hasEvidence: false, resultDueMs: null }, close + HOUR), { state: "awaiting-evidence", byHandFrom: close + 6 * HOUR });
  assert.deepEqual(votingReadiness({ closeTimeMs: close, hasEvidence: false, resultDueMs: null }, close + 7 * HOUR), { state: "open", withEvidence: false });
  assert.deepEqual(votingReadiness({ closeTimeMs: close, hasEvidence: false, resultDueMs: null, disputed: true }, close + HOUR), { state: "open", withEvidence: false });
});

test("Admin has a Match cards page under Verify, and Validation says which markets are not open for voting yet", () => {
  const admin = readFileSync("src/components/AdminDashboard.tsx", "utf8");
  assert.match(admin, /activeSection === "match-cards" && <OwnerMatchCardsPanel \/>/);
  const validation = readFileSync("src/components/OwnerValidationPanel.tsx", "utf8");
  assert.match(validation, /Not open for voting yet/);
  assert.match(validation, /votingReadiness\(/);
  assert.match(readFileSync("src/components/VerifyValidatorDashboard.tsx", "utf8"), /votingReadiness\(/);
});
