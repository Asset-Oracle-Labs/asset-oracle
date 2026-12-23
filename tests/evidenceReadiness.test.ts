import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readinessOf, type EvidenceStatus } from "../src/utils/evidenceReadiness.ts";
import type { StoredMarketProposal } from "../src/markets/marketApi.ts";

const proposal = (sourceId = "rwapipe") => ({
  id: "p",
  status: "APPROVED",
  resolvesAt: "2026-12-20T06:15:12.655Z",
  resolutionRule: { sourceId, observationTime: "2026-12-20T06:00:12.655Z" },
}) as unknown as StoredMarketProposal;
const status = (extra: Partial<EvidenceStatus> = {}): EvidenceStatus => ({
  proposalId: "p", hasEvidence: false, lastAttemptedAt: "2026-12-20T08:12:11Z", lastError: "Too late", windowEndsAt: "2026-12-20T08:15:12.655Z", ...extra,
});
const now = Date.parse("2026-12-23T15:40:00Z");

test("a market settled on chain with no evidence is not asked for again (#503)", () => {
  assert.equal(readinessOf(proposal(), [], now, status({ finishedOnChain: true })), "finished");
  // Without the flag (or from an older server) it still needs the owner.
  assert.equal(readinessOf(proposal(), [], now, status()), "ready");
  assert.equal(readinessOf(proposal(), [], now, status({ finishedOnChain: false })), "ready");
});

test("stored evidence and validator-decided markets keep their places", () => {
  assert.equal(readinessOf(proposal(), [], now, status({ hasEvidence: true, finishedOnChain: true })), "collected");
  assert.equal(readinessOf(proposal("human-validation"), [], now, status({ finishedOnChain: true })), "human");
  assert.equal(readinessOf(proposal(), undefined, now), "checking");
  assert.equal(readinessOf(proposal(), [], Date.parse("2026-12-20T07:00:00Z"), status({ windowEndsAt: "2026-12-20T08:15:12.655Z" })), "not-ready");
});
